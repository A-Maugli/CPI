# Concordium Trusted Agents Hackathon, December 2026

## Submission Details [Required]

**CPI — Concordium–Proton Integration**

### Basic idea

Store wallet recovery secrets securely in Proton Pass. But what happens if the user also loses their Proton password?

Proton offers password reset and contact-assisted data recovery. CPI uses Concordium blockchain transactions to help a trusted recovery contact verify a recovery request.

### From vision to reality

Our original idea was full recovery, even after losing the original wallet seed phrase.

We could not establish a supported, privacy-preserving mechanism to prove that two independently issued Concordium identities belong to the same person.

We therefore reduced the scope: CPI v1 requires access to the original Concordium account.

### Alice–Bob Demo

- Alice submits a registration transaction to Concordium and shares its ID with Bob, her trusted recovery contact.
- During recovery, Bob sends Alice a random challenge.
- Alice responds with a new transaction from the same account.
- CPI verifies both transactions through twelve deterministic checks.

Bob makes the final recovery decision.

Try it: [https://cpi1.web.app/demo/](https://cpi1.web.app/demo/)

### CPI Recovery Verifier

A public MCP verification service, registered in the Concordium Agent Registry (#1699), with a Verified by Concordium badge and a published Agent Card.

[https://cpi1.web.app/](https://cpi1.web.app/)

### Concordium MCP Transaction Signer

An additional, reusable tool for signing MCP-generated smart-contract transactions with the Concordium Browser Wallet.

[https://cpi1.web.app/signer/](https://cpi1.web.app/signer/)

### Implementation

Developed in cooperation with ChatGPT (GPT-6.2). Deployed and tested on Concordium Testnet.

Release validation: 51 automated tests, 20 hosted-demo acceptance checks and 14 Concordium badge verification checks — all passed.

Source code: [https://github.com/A-Maugli/CPI](https://github.com/A-Maugli/CPI)

## Link to Code [Required]
https://github.com/A-Maugli/CPI

## Link to Demo Video [Required]
https://youtu.be/9PWhlwN7KKM

## Testnet link
Original agent registration transaction
https://ccdexplorer.io/testnet/transaction/2dae88702d7058b468d34ca88ce5ccde30eb223ac5a9a0ed88542fc13568653d
Agent Registry — successful Agent Card URI and metadata update
https://ccdexplorer.io/testnet/transaction/30efe7441b4ed654b65245f559c022fc58981771bae8c25dc7c44cc59795dfdb

## Which Concordium components does your project use? [Required]
Slect all that apply.

[ ] Concordium ID / Verify and Access

[x] Agent Registry & Verified by Concordium Badge

[ ] x402 payments

[ ] Protocol-Level Tokens

[ ] Sponsored transactions

[x] Agent Registry MCP server

[ ] A2A

[x] Other

## Your path to mainnet [Required]
Explain how your project would move from testnet to production: what is left to build, who would use it, and how.

CPI v1 is a working Testnet prototype intended for Proton users and their trusted recovery contacts.

Moving CPI v1 to Mainnet would require:

- Automate the current email-based communication between Alice and Bob, including registration, challenge generation, recovery evidence exchange and verification.
- Adapt CPI to Concordium Mainnet, implement single-use challenges, replay protection and authenticated recovery notifications, and conduct a comprehensive security review.
- Launch a pilot with real Proton users and their trusted recovery contacts.
- Approach Proton to explore a direct integration of the CPI verification service into its existing account recovery infrastructure.
- Investigate whether cryptographic recovery evidence on Concordium could eventually replace the need for a human recovery contact.

This could open up a particularly interesting collaboration between Concordium and Proton, combining blockchain-based verification with secure email, password management and account recovery services.

## Link to Presentation
https://cpi-recovery-verifier.web.app/slides/CPI_slides_v0.3.pdf

## Live Demo Link
https://cpi1.web.app/demo/