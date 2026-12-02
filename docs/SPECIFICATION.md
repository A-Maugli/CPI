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
4. The CPI Verifier Agent retrieves TX1 from Concordium, confirms that the transaction finalized successfully, and reads its transaction ID and sender account address.
5. Alice sends Bob an email **from `user_proton_email` to `recovery_user_proton_email`**, including the **TX1 transaction ID**, network (`testnet`), a short explanation, and instructions to retain the message. Bob can inspect TX1 independently in CCDExplorer.
6. Bob retains the original enrollment email containing TX1’s transaction ID.

**MVP TX1 payload, version 1 (exact raw UTF-8 bytes):** `CPI:V1:REGISTER`. The earlier CLI-created CBOR payload is intentionally rejected by v1 verification.

**No Proton email address, ID document number, identity object, or raw personal data is placed on-chain.**

## 5. Protocol: recovery

1. Alice resets her Proton password via a **separate Proton-supported method** and regains access to her mailbox, although older encrypted data may remain inaccessible.
2. Alice initiates Proton contact-assisted data recovery. Bob receives the genuine Proton request/notification.
3. After independently viewing the Proton recovery notification, **Bob—not Alice—creates** a fresh, unpredictable request challenge (at least 128 bits). Bob sends the challenge to Alice through their established contact channel and keeps a copy (for example, the sent email) associated with this recovery request. The challenge must **not** contain the Proton recovery link, token or other recovery secret.
4. Alice prepares **TX2**, another Register Data transaction, from the **same Concordium account A** as TX1. Its payload contains the CPI version, recovery operation and the challenge (or hash of challenge).
5. Alice signs/submits TX2 and waits for finalization.
6. Alice sends Bob a new email from her Proton address with the **TX2 transaction ID** and verification instructions.
7. Bob uses CPI Verifier (or a trusted third-party verifier) to validate TX1, TX2 and the recovery challenge, then decides whether to approve the request in Proton's own interface.

**MVP TX2 payload, version 1 (exact raw UTF-8 bytes):** `CPI:V1:RECOVER:` followed immediately by Bob's 32-byte random challenge as **64 lowercase hexadecimal characters**. No separators, email addresses, or Proton tokens are included. Bob checks the exact challenge he created. The register-data transaction serializes the payload with its own length prefix, but the on-chain registered data is exactly these UTF-8 bytes.

**Do not place Proton recovery secrets, recovery links, reusable access tokens or account reset tokens on-chain.** Bob’s independently generated challenge binds the evidence to his current recovery decision; a public or predictable value from the Proton notification alone is insufficient.

## 6. Transaction verification

Proposed function:

```text
verify_recovery(registration_tx_id, recovery_tx_id, challenge, recovery_notice_time, network)
```

Verification rules:

1. Both transaction IDs resolve **on the explicitly selected network**.
2. TX1 and TX2 are **finalized, successful account transactions** of type `RegisterData`.
3. Their payloads are correctly parsed and tagged `CPI:V1:REGISTER` and `CPI:V1:RECOVER` respectively.
4. Both transactions originate from the **same underlying account**, using exactly matching sender addresses in v1. Concordium address-alias equivalence is **not handled in v1**; such cases may cause a false rejection (fail closed).
5. The finalized block timestamp of TX2 is later than that of TX1 **and later than the timestamp of the genuine Proton recovery notification received by Bob**. Bob supplies that notification time as trusted context; a time typed by Alice without independent confirmation is not sufficient.
6. The TX2 challenge matches the fresh challenge **created by Bob and sent to Alice** for this particular Proton notification. Bob can confirm the expected challenge from his retained sent message.
7. Bob uses each challenge for one recovery decision only. A **stateless CPI verifier cannot globally enforce one-time consumption**: rechecking the same TX2 with the same inputs can give the same result. It must not claim that a challenge is unused or a recovery request newly approved. The required TX2 timestamp check does not itself prevent replay.
8. The verifier returns evidence and detailed failure reasons; it **does not automatically instruct Proton to unlock data**.

Sample output (illustrative, not a real chain result):

```json
{
  "verified": true,
  "network": "testnet",
  "registration_tx_id": "<TX1>",
  "recovery_tx_id": "<TX2>",
  "same_account": true,
  "registered_account": "<TX1_SENDER_ADDRESS>",
  "recovery_after_request": true,
  "challenge_matched": true,
  "badge_verified": null,
  "explanation": "The two finalized transactions were authorized by the same Concordium account."
}
```

The badge field is separate: agent verification must **not** be presented as user verification.

## 7. Additional operations

### `get_signer(registration_tx_id)`

Read TX1’s sender from Concordium and return its account address and relevant transaction metadata.

### Revocation — out of scope for v1

CPI v1 does not implement revocation. A later version may add an on-chain revocation operation tied to TX1. Bob can separately use Proton’s own recovery-contact controls; an old CPI enrollment email must not be interpreted as proof that a Proton contact is still authorized.

## 8. Agent identity and accountability

- Register **CPI Verifier Agent** in Concordium's Agent Registry on **Testnet**.
- Publish an Agent Card describing its verification service and interfaces.
- Verify Agent Card integrity and badge with Agent Registry MCP (`network=testnet` explicitly).
- Return registry/badge results separately from user/account-continuity results.
- Maintain a minimal, privacy-aware operational log for demo reproducibility. No wallet seed, mailbox password, or Proton recovery secret in logs.

## 9. Challenge design and decisions

### Stateless recovery challenge (v1)

1. Bob receives and independently inspects the **genuine Proton recovery notice**. The notice and its URL are not uploaded to CPI or published on-chain.
2. Bob generates a fresh, unpredictable **128-bit or 256-bit random value** locally. He may add a short human-readable label (e.g. `recovery 2026-12-01`). He sends the challenge to Alice and retains his sent message as the record of which challenge belongs to this notification.
3. Alice receives Bob’s challenge through their established communication channel.
4. Alice commits to the challenge in TX2. CPI checks its exact value against the one Bob supplies to verification; TX2 must be finalized after the trusted time of the Proton notification.
5. Bob approves or rejects the **one** Proton request himself, then treats that challenge as consumed for his own decision-making and does not reuse it for another recovery attempt.

The CPI verifier remains **stateless**: it does not generate or retain nonces, record approvals, or claim to prevent reuse across independent verification calls. The blockchain prevents replay of identical *transactions*, but not repeated presentation of a finalized TX2 as evidence. Bob's fresh challenge and one-time human decision provide request-specific replay resistance, **not server-enforced single-use guarantees**.

A value derived only from Proton notification text or timestamps may be predictable or reusable. Never hash or publish a recovery URL or access token: a hash is not a suitable substitute for keeping a recovery secret confidential.

### Email sender assurance

The display `From:` address alone can be spoofed. Repeating an `email_sender` field inside the message or an attachment **does not authenticate it**; the same attacker can forge both. Bob should rely on the previously retained enrollment correspondence, mail-client anti-spoofing checks, and his independent verification of TX1. SPF/DKIM/DMARC can strengthen domain authentication but cannot by themselves identify the human sender. Mailbox compromise or a forged original enrollment message remain risks.

### Remaining implementation choices

- **Transaction schema:** precise binary payload encoding and network parsing; at most 256 registered data bytes.
- **Account aliases:** full canonical handling is deferred beyond v1. The v1 verifier will compare sender addresses directly, and explicitly flag that alternate aliases of one account may be rejected.
- **Verifier interface:** small CLI plus an MCP-exposed verification tool. The actual MCP package and SDK integration require implementation and tests.

## 10. Explicit non-goals and trust limits

- **Lost 24-word Concordium seed** is NOT recoverable with v1.
- Control of account A is not equivalent to guaranteed natural-person identity if signing keys are stolen, shared or compromised.
- Given an uncompromised, exclusively controlled signing key, the two transactions are strong continuity evidence for Alice. The chain does not perform new KYC at each signature; compromised, shared or replaced signing authority undermines that inference.
- CPI verifies evidence for Bob; **Bob decides**, and Proton performs the actual recovery.
- CPI does not decrypt old Proton mail or restore an encryption key.
- Neither Proton account ownership nor acceptance as Proton recovery contact is established solely by a Concordium transaction.

### HTTP verification integration (CPI v1 demo)

`POST /api/recovery/verify` accepts `registration_tx_id`, `recovery_tx_id`,
`challenge` and `recovery_notification_time` (ISO 8601 with explicit timezone).
No wallet connection is necessary to call this endpoint.

The verifier enforces exact `CPI:V1:REGISTER` and
`CPI:V1:RECOVER:<64 lowercase hex characters>` raw UTF-8 data,
finalization, execution success, matching senders, and chronological ordering:
TX1 before Bob's Proton notification, TX2 after that notification.
It returns individual check results and `failed_checks` for inspection.

A successful result does not authorize Proton recovery by itself: Bob must
validate the Proton request independently and decide whether to approve it.
