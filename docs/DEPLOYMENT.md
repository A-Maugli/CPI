# CPI deployment — Firebase

This guide describes the Testnet prototype configuration in the repository as of December 5, 2026. Cloud operations require authorized access to the Firebase project; cloning the repository does not grant deployment rights.

## Components

- Firebase project: `cpi-recovery-verifier` (`.firebaserc`).
- Node.js 24 second-generation HTTPS functions: `mcp` and `demoTransactions` in `europe-west1`.
- Public endpoint: `https://europe-west1-cpi-recovery-verifier.cloudfunctions.net/mcp`.
- Hosting directory: `public/`; Agent Card: `.well-known/agent-card.json`.
- Hosting serves the landing page and the generated Vite demonstration at `/demo/`. Both the P7 service and the hosted demo were publicly deployed on December 5, 2026.

## Prepare and test locally

From the repository root, with Node.js 24, Firebase CLI and a working emulator environment:

```bash
npm ci
npm test
npm audit
(cd functions && npm ci && npm audit)
node scripts/prepare-firebase.mjs
firebase emulators:start --only functions --project cpi-recovery-verifier
```

The preparation step is required on a clean checkout: `functions/src/` is generated and ignored. `firebase.json` also runs this step before deployment. The functions-only emulator does not rely on the Vite UI or local API.

Connect MCP Inspector using Streamable HTTP to:

`http://127.0.0.1:5001/cpi-recovery-verifier/europe-west1/mcp`

Use the reproducible inputs in [MCP.md](MCP.md). The emulator allows the configured localhost Inspector Origin values; the deployed handler permits the two canonical Firebase Hosting origins and rejects other supplied Origin headers.

## Deploy functions

```bash
firebase deploy --only functions --project cpi-recovery-verifier
```

The predeploy script recreates `functions/src/` using an explicit nine-module allowlist. Edit `src/`, never the generated files. The function uses 256 MiB memory, one CPU, zero minimum instances, two maximum instances, concurrency 10 and a 60-second timeout. It is publicly invokable and checks raw request body length against 16 KiB after framework parsing. Budget alerts and instance limits do not guarantee a maximum bill.

After deployment, connect MCP Inspector to the public endpoint. List tools, verify the real TX1/TX2 example and test a different valid challenge. A wrong challenge must produce `verified: false`, not a successful evidence report. Malformed input should produce a tool error. Record actual acceptance results; local tests alone are not cloud acceptance evidence.

## Deploy hosting

```bash
sha256sum public/.well-known/agent-card.json
firebase deploy --only hosting --project cpi-recovery-verifier
curl -fsS https://cpi-recovery-verifier.web.app/.well-known/agent-card.json -o downloaded-agent-card.json
cmp public/.well-known/agent-card.json downloaded-agent-card.json
sha256sum downloaded-agent-card.json
rm downloaded-agent-card.json
```

The committed Agent Card hash is `91fabde791095610e7d45fabe4824693c63aeecc3a2e65c947724123380d4f82`. Do not reformat the card or change line endings. A legitimate metadata change requires a corresponding on-chain hash update; see [agent registration](../agent-registry/AGENT_REGISTRATION.md).

[Check badge](https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9WxqBAcnCGY2zmTP5y) after deployment. A Hosting-only landing page change need not change Agent Card bytes. The local signer is not deployed by Firebase Hosting.


## Hosted Alice–Bob demonstration

The local `npm run dev` / `npm run api` workflow remains available. The production Vite build uses `/mcp` for Bob's Streamable HTTP tool call, and `/api/transaction/**` for Alice's read-only transaction evidence. Hosting rewrites these paths to `mcp` and `demoTransactions` respectively. The latter does not expose REST recovery verification. Its finalization wait is shorter than the local API; retain the transaction ID if finalization is not confirmed.

```bash
npm ci
(cd functions && npm ci)
npm test
npm run build:demo
node scripts/prepare-firebase.mjs
firebase emulators:start --only hosting,functions --project cpi-recovery-verifier
```

Open `http://127.0.0.1:5000/demo/`. Verify existing evidence with Bob, test a wrong challenge, then connect a Testnet Browser Wallet and submit TX1/TX2. Confirm the network requests use `/mcp` and `/api/transaction/` and that the landing page and Agent Card still work. These core emulator checks passed on the developer’s machine on December 5; repeat after integration if needed. Landing page and Agent Card public checks remain part of the deployment gate.

```bash
firebase deploy --only functions --project cpi-recovery-verifier
firebase deploy --only hosting --project cpi-recovery-verifier
```

Repeat the acceptance checks at `https://cpi-recovery-verifier.web.app/demo/`. Both functions are publicly invokable; Origin checks are not authentication or abuse protection. Do not enter wallet secrets or Proton credentials. The Agent Card is unchanged. The new browser client supports JSON and finite SSE responses; the emulator exercised the actual MCP SDK transport successfully. Public MCP and transaction transport acceptance passed; see the P8 report. A fresh Agent Card byte comparison and badge recheck remain unrecorded.

## Recorded hosted-demo deployment

Functions were deployed separately (`firebase deploy --only functions:demoTransactions --project cpi-recovery-verifier`, then `firebase deploy --only functions:mcp --project cpi-recovery-verifier`), followed by Hosting. A landing-page link-only fix at `99ac68f` was followed by a Hosting-only redeployment. See [P8 acceptance](INTEGRATION_TEST_REPORT.md) for results. For future releases, use Cloud Run request logs if browser network inspection is unavailable; these establish backend receipt, not the absence of all localhost traffic. No redeployment is required solely to publish release documentation and package version metadata; deployed package metadata may therefore remain at 1.0.0.
