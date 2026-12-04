# CPI v1 consolidation

## P1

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


### P1 follow-up — December 4, 2026

The developer reported all 27 tests passing on Node.js v24.22.3 and a successful Browser Wallet/Testnet demonstration (12/12 evidence checks). Changing one challenge character yielded `verified: false` with only `recovery_payload` failing. P1 was committed and pushed on `consolidation` as `5b96740`. This commit includes the public landing page inherited from `firebase-mcp`.

## P2 — Shared checks and typed validation

Base: `20_CPI.zip`, Git archive identifier `5b9674079777e4920bf9c112095cc8245acfc590`.

### Changes

- Introduce `validation.mjs`: shared transaction-ID and challenge patterns, input validation, recovery notice parsing, and `CpiValidationError`. Keep the existing `validateChallenge` export from `recovery_protocol.mjs`. Zod uses the same patterns; independent boundary validation remains in place. The notice parser retains the v1 format and JavaScript `Date.parse` semantics, including calendar normalization behavior.
- Introduce `transaction_evidence.mjs`: pure predicates for finalization, execution success, transaction type, exact expected payload bytes and nonempty sender comparison. Both submission verification and full recovery verification use them without changing the public check names or successful response shapes. Non-string evidence payloads now fail the payload check rather than throwing.
- Replace message-based error classification in HTTP and MCP with typed validation errors. A lookup dependency's error is not classified as caller input failure, even if its text or type matches a validation error. Local HTTP lookup errors return a sanitized 502 response without the old internal `detail` field; public MCP error format and messages are retained. The local API still uses a syntactic sender check, not full account-address validation.
- Extend the Firebase source allowlist from six to eight modules; no dependency or Firebase configuration changes.
- Add nine regression tests, for 36 expected automated test results. No UI layout, wallet connection behavior, file renames, signer, public hosting files, or Agent Card changes in P2.

### Verification in the editing environment

Node.js v22.16.0: 35 offline tests passed (14 protocol/verifier, 7 MCP adapter, 14 HTTP API). Full `npm test` produced 35 passes and one load failure because `@concordium/web-sdk` is not installed. No new dependency installation was attempted in this pass. JavaScript syntax checks and the eight-module Firebase preparation script passed. The Agent Card SHA-256 is unchanged: `91fabde791095610e7d45fabe4824693c63aeecc3a2e65c947724123380d4f82`.

### Remaining verification

Run `npm test` on Node.js 24 with the existing dependencies (36 expected passes). Repeat positive and negative checks through the local web demo using already finalized evidence, and through the local STDIO MCP Inspector. Test the Firebase emulator and deployed MCP in the later integration/deployment phase. The P2 patch does not change the live service. No live wallet, gRPC, MCP, Firebase, or badge tests are claimed for P2 in the editing environment.

The shared wallet connection and five-section UI redesign remain separate work. The current timestamp semantics, challenge consumption, identity equivalence and account-alias policy are not changed by P2.


### P2 follow-up

The developer reported 36/36 automated tests passing, successful STDIO MCP positive and double-negative checks on the consolidation branch, and successful web checks (one positive, two negative). P2 was reported committed. The exact new commit identifier and remote synchronization have not been independently checked.

## P3 — Structural consolidation

Base reconstructed by applying `21_CPI_P2.patch` to `20_CPI.zip`. The new developer archive was not available in the editing environment, so the exact P2 commit must be checked on the development machine before applying this patch.

Rename the Testnet client, transaction evidence lookup (including its internal exported function), local demo API and registration controller; move the gRPC diagnostic to `test/`; rename matching tests. Update module imports, browser script references, Firebase source allowlist, package scripts, and current documentation. Retain `npm start`, `npm run api`, `npm run dev`, and `npm run mcp`; add explicit manual diagnostic scripts. Remove the unused `main` entry pointing to nonexistent `index.js` in the private package. Keep the standalone Register Data helper and its diagnostic. No UI redesign, protocol, dependency, public MCP contract, Agent Card, hosting file or Firebase configuration changes are intended.

### Verification in the editing environment

Node.js v22.16.0: all 35 SDK-independent regression tests passed. The full suite could not load the SDK-dependent ByteArray test because the Concordium Web SDK is not installed. JavaScript syntax, relative imports, browser entry-point paths, npm script paths and the eight-file Firebase preparation were checked. The public Agent Card remains byte-identical. No live Testnet, browser, MCP, Firebase emulator or deployment test is claimed for P3. Run all 36 tests and the renamed live diagnostics on the development machine, followed by the local web and STDIO MCP regression checks.
