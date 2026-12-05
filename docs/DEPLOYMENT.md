# CPI deployment — Firebase

This guide describes the Testnet prototype configuration in the repository as of December 4, 2026. Cloud operations require authorized access to the Firebase project; cloning the repository does not grant deployment rights.

## Components

- Firebase project: `cpi-recovery-verifier` (`.firebaserc`).
- Node.js 24 second-generation HTTPS function: `mcp` in `europe-west1`.
- Public endpoint: `https://europe-west1-cpi-recovery-verifier.cloudfunctions.net/mcp`.
- Hosting directory: `public/`; Agent Card: `.well-known/agent-card.json`.
- Hosting serves the public CPI project landing page, not the root Vite wallet demonstration. The consolidated build has not yet been accepted in the emulator or deployed; the commands below are instructions for P6/P7, not a record of execution.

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

The preparation step is required on a clean checkout: `functions/src/` is generated and ignored. `firebase.json` also runs this step before deployment. The emulator does not rely on the Vite UI or local API.

Connect MCP Inspector using Streamable HTTP to:

`http://127.0.0.1:5001/cpi-recovery-verifier/europe-west1/mcp`

Use the reproducible inputs in [MCP.md](MCP.md). The emulator allows the configured localhost Inspector Origin values; the deployed handler rejects supplied Origin headers.

## Deploy functions

```bash
firebase deploy --only functions --project cpi-recovery-verifier
```

The predeploy script recreates `functions/src/` using an explicit eight-module allowlist. Edit `src/`, never the generated files. The function uses 256 MiB memory, one CPU, zero minimum instances, two maximum instances, concurrency 10 and a 60-second timeout. It is publicly invokable and checks raw request body length against 16 KiB after framework parsing. Budget alerts and instance limits do not guarantee a maximum bill.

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
