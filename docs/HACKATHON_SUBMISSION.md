# Concordium Trusted Agents Hackathon, December 2026

## Submission Details [Required]

**CPI — Concordium–Proton Integration**

CPI v1 is a recovery verification agent designed to assist Proton users and their trusted recovery contacts during account recovery following a password reset.

The basic idea is to use the Concordium blockchain as an independent source of evidence that the user still controls the same Concordium account that they registered before the recovery event.

Before any recovery event, Alice submits a registration transaction (TX1) to Concordium and shares its ID with Bob. During recovery, Bob generates a random challenge. Alice submits a second transaction (TX2) containing the challenge using the same Concordium account. The CPI MCP tool performs 12 verification checks and returns structured evidence to Bob, who retains the final recovery decision.

The project was developed step by step:

- Implementing Concordium `RegisterData` transactions using `create_register_data()` and `send_register_data()`.
- Implementing `get_transaction_evidence()` and `verify_recovery()` to retrieve and verify registration and recovery transactions through Concordium Testnet gRPC.
- Building a simple web application to demonstrate the activities of Alice (the Proton user) and Bob (her trusted recovery contact), using the Concordium Browser Wallet.
- Encapsulating the verification function as an MCP tool, `verify_recovery_evidence`, initially using the stdio transport (`npm run mcp`).
- Testing the MCP server with MCP Inspector (`npx @modelcontextprotocol/inspector node src/mcp.mjs`).
- Porting the MCP server to Firebase Cloud Functions using Streamable HTTP.
- Testing the server locally using the Firebase Emulator (`firebase emulators:start --only functions`).
- Deploying the MCP server (`firebase deploy --only functions`) and testing the public endpoint with MCP Inspector.
- Building and publishing the Agent Card using Firebase Hosting (`firebase deploy --only hosting`).
- Using the Concordium Agent Registry MCP server, including `build_agent_card`, `build_agent_badge`, `build_set_agent_uri` and `check_badge`, to establish and verify the agent’s registered identity.
- Building a lightweight Concordium MCP Transaction Signer to sign and submit MCP-generated smart-contract transactions through the Concordium Browser Wallet while preserving their serialized binary parameters.
- Building a landing page and deploying the interactive Alice–Bob demonstration.

And, throughout the entire development process: testing, testing and testing.

The recorded release validation includes 51 successful automated tests, 20 successful hosted-demo acceptance checks and 14 successful Concordium badge verification checks.

The agent is registered on Concordium Testnet as Agent #1699 and has obtained the Verified by Concordium Badge.

**Live demo:** https://cpi-recovery-verifier.web.app/demo/

**Running the demo:** A Concordium Browser Wallet with a funded Testnet account is required to create registration and recovery transactions. Challenge generation and evidence verification require neither a wallet nor Testnet CCD.

**Public MCP endpoint (Streamable HTTP):**
https://europe-west1-cpi-recovery-verifier.cloudfunctions.net/mcp

**Independent Concordium badge verification:**
https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9WxqBAcnCGY2zmTP5y

The demo uses real Concordium Testnet transactions and a simulated Proton recovery scenario. No Proton credentials are required. CPI provides additional recovery evidence; it does not perform the Proton account recovery itself.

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