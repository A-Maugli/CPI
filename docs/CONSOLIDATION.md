# CPI v1 consolidation — P1

Base snapshot: `17_CPI.zip` (archive commit identifier `03f5494d58005bd471704aec4dbaeb8c765e7056`).

## Changes

- Use `recovery_protocol.mjs` as the shared payload definition for both browser controllers, the local HTTP API and the manual transaction-construction diagnostic.
- Preserve the existing registration wait request and response. For TX2, pass `kind=recovery` and `challenge` to the same local endpoint, in addition to `sender`. Validate the challenge before blockchain operations and compare the exact expected recovery bytes.
- Make the TX2 UI check `verified`, not only finalization and execution success. This is a submission check, not Bob's full recovery verification. The challenge is sent only to the loopback demo API after transaction submission; it is intended to be public on-chain evidence, not a secret credential.
- Export `createApiServer` with injected blockchain operations for HTTP regression tests. Direct execution (`npm run api`) retains the loopback port and the existing live lookup and wait operations.
- Add literal-byte protocol fixtures and ten HTTP regression tests to `npm test`.

## Compatibility boundaries

The CPI v1 payload format, twelve-check verifier, MCP tool and response, Agent Card, Firebase configuration, dependencies and lockfiles are unchanged. No source modules were renamed in this pass. `public/index.html` remains the placeholder from the supplied snapshot; a newer landing page, if available, must be merged separately rather than overwritten.

## Verification

Node.js v22.16.0 (the documented deployment target is Node.js 24):

```sh
node --test test/test_verify_recovery.mjs test/test_mcp_recovery.mjs test/test_api.mjs
```

Result: 26 passed, zero failed (11 protocol/verifier, 5 MCP adapter, 10 local HTTP API). The HTTP tests use an ephemeral loopback port and synthetic transaction evidence, not the live Testnet.

Full `npm test`: 26 passed, one failed to load because `@concordium/web-sdk` was unavailable. The attempt to install locked dependencies encountered DNS failures (`EAI_AGAIN`) and npm exited with an error. No SDK serialization result, browser build, wallet signing, live gRPC, live MCP, badge validation or deployment is claimed for this pass.

Agent Card SHA-256 (unchanged from input):

`91fabde791095610e7d45fabe4824693c63aeecc3a2e65c947724123380d4f82`

## Next steps

1. On the development machine with Node.js 24 and registry access, run `npm ci` and `npm test` (27 expected test results), then test the browser demo with `npm run dev` and `npm run api`.
2. Test TX1, TX2 and the full recovery flow using the Browser Wallet and Testnet.
3. Consolidate common evidence checks, validation rules and typed error handling in a separate pass. Retain the twelve public check names and the MCP contract.
4. Review the proposed file renames, startup scripts and documentation. Do not deploy until the appropriate regression and integration tests pass.
