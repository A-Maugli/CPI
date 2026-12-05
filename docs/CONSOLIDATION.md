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


### P3 follow-up

The developer reported all 36 automated tests passing, successful live gRPC, transaction lookup and unsigned transaction construction diagnostics, and successful positive and double-negative STDIO MCP checks. The push advanced `consolidation` from `ab411d1` to `4df631b`. The archive `24_CPI.zip` contains commit identifier `4df631beed1116184771c9af18bfb3d4624c85c0`. A P3 browser regression result was not supplied.

## P4 — Local demo and wallet session

Base: `24_CPI.zip`, commit `4df631beed1116184771c9af18bfb3d4624c85c0`.

- Arrange the root Vite demo into five independent sections: Utility, Alice TX1, Bob challenge, Alice TX2, Bob verification. Keep inputs and outputs separate, with manual copy/paste between roles. Keep the Firebase landing page unchanged.
- Share a single in-memory wallet session across TX1/TX2. Use `requestAccounts`, verify that the reported selected account is among the returned accounts, and check the Testnet genesis hash. The existing administrative signer's genesis constant is reused in the new session module without changing the signer. Recheck account and network before each signing request; invalidate on account/chain events and block overlapping wallet operations. Retain the original sender and returned transaction ID even if the wallet state changes during approval. A local disconnect does not revoke extension permissions or cancel an outstanding signing request.
- Use the existing read-only transaction endpoint for wallet-free lookup. Retain the previous explicit TX1 submission check against the connected account. Share the TX1/TX2 submission UI and existing wait endpoint, with separate results and errors. Clear stale Bob verification results when his inputs change; do not overwrite Bob's inputs from Alice's actions or challenge generation.
- No changes to the protocol, twelve-check verifier, API routes, MCP interfaces, dependencies, Firebase source allowlist, administrative signer, public hosting files or Agent Card.
- Add 12 offline wallet-session tests using a fake provider (48 expected total automated results). These do not prove compatibility with the actual browser extension. Test the five sections, wallet connection/disconnection, account and network changes, cancellation and both real submissions on the development machine. Test Bob's positive and negative checks while disconnected. Review the wallet account and network before approving any transaction; new TX1/TX2 submissions cost Testnet CCD.

Browser Wallet API references: https://www.npmjs.com/package/@concordium/browser-wallet-api-helpers and https://docs.concordium.com/en/mainnet/tutorials/using-ID-in-dApps/wallet-connectors-tutorial.html.

### Verification in the editing environment

Node.js v22.16.0: 47 SDK-independent tests passed (including all 12 new wallet-session tests). Full `npm test` produced 47 passes and one load failure because the Concordium Web SDK is unavailable. JavaScript syntax and HTML target IDs were checked; the Agent Card hash remains unchanged. No real wallet, browser/Vite, live Testnet or deployment test was performed here. The expected result on the developer's Node.js 24 installation is 48/48.

### P4 follow-up — December 5, 2026

The developer reported 48/48 automated tests passing after the final Utility text change and all nine manual checks passing: both transaction buttons disabled after disconnect; wallet-free lookup; no cross-section writes from challenge generation or transaction IDs; positive and negative (challenge and notice time) wallet-free Bob verification; positive and negative STDIO MCP checks; and correct warning display. Real Testnet TX1 `653f1c4aa86e9dbf837963d1cc00b1ef68e186655bfdd03b529547df49f3628f` finalized at `2026-12-04T23:21:51.341Z`; TX2 `e3f495da329e90f072049cc774e18d0ff8b985f36f724fde429af269d2ae41b5` finalized at `2026-12-04T23:22:49.341Z`. Both submission checks matched sender, type and payload. The notice time was simulated (`2026-12-04T23:22:00.605Z`). Reconnection to a different authorized account than the wallet UI selection was observed; exhaustive active account-switch behavior is not established. The final archive `26_CPI.zip` identifies commit `daef6c6cd6b235b8fdb19e81021b9b5c39e4834d`.

## P5 — Documentation consolidation

Documentation-only changes based on the exact P4 archive. Preserve historical test records, distinguish developer-reported tests from editing-environment checks, update the local workflow and record the original IDP research separately. No protocol, runtime, dependency, hosting, Agent Card or deployment configuration changes are intended.

P6: repeat local integration as needed, prepare Firebase modules, test the emulator over Streamable HTTP, check the existing public endpoint and badge, and record which revision each result covers. P7: authorized merge/deployment and post-deployment acceptance. Do not treat an earlier public endpoint result as verification of the consolidated revision.

## P6 — Integration testing

Tested baseline: `28_CPI.zip`, commit `bf27cb818db0117ca3f3d985b580a79c41ed62a0`. The developer reported 48/48 automated tests passing and successful local web, HTTP API, STDIO MCP, Firebase preparation and emulator integration checks. Existing public deployment checks establish a pre-deployment baseline only. Agent Card integrity, badge verification and administrative signer tests passed, including two finalized Testnet updates and prepared-input invalidation. External wallet and possible CIS-8004 semantics observations remain open.

See [Integration test report](INTEGRATION_TEST_REPORT.md) for detailed evidence, limitations and the P7 acceptance gate. P6.9 is documentation-only and awaits developer review and commit. No deployment or merge is claimed.

### P6 follow-up

P6.9 was committed and pushed as `d2599a88c70f0a6568bdc83866d0c1ea12a24e2b`; the developer reported 48/48 tests passing and a clean working tree. This revision is the base of `30_CPI.zip` and the P7 deployment.

## P7 — Release consolidation and deployment

On December 5, 2026, the developer reported successful fast-forward integration into `main`, 48/48 regression tests, synchronization with GitHub, separate Firebase Functions and Hosting deployments, eight public MCP checks, two public HTTP guard checks, and automated Agent Card and registry verification (14/14 boolean registry checks). See [Integration test report](INTEGRATION_TEST_REPORT.md) for the deployed revision, evidence and limitations. The existing branches were retained. No Agent Card or protocol change was required.

P7.1–P7.7 are accepted within the recorded scope. P7.8 records these results; documentation commit and proposed release tag publication remain pending. The proposed tag `v1.0.0` identifies the deployed revision `d2599a88c70f0a6568bdc83866d0c1ea12a24e2b`. This documentation update does not require redeployment. P8 test automation is proposed separately and has not been implemented.

## Hosted-demo consolidation — December 5, 2026

The developer-tested `34_CPI.zip` is the candidate baseline. The documentation-only consolidation preserves all runtime source, dependency locks and Agent Card bytes. The missing non-secret `.env.example` template was restored from `32_CPI.zip` because the archive exclusion pattern omitted it. Generated Firebase sources are retained for comparison but remain ignored in Git. See [Integration test report](INTEGRATION_TEST_REPORT.md) for the emulator results and remaining public deployment gate.

## v1.1.0 release preparation — December 5, 2026

The historical pending states above are superseded by the hosted-demo deployment and P8 manual acceptance record. The original `v1.0.0` tag exists at `d2599a8`. The hosted-demo feature commit `be9c166` was merged at `7e79e83`; the final landing-page link fix is `99ac68f`. The clean main archive `36_CPI.zip` identifies that exact commit. The release preparation changes documentation, reproducible evidence and package version metadata only; runtime source, dependency resolutions, MCP contract and Agent Card bytes are preserved. Tag creation and publication remain developer actions. The earlier proposed automated P8 suite is still future work; P8 here denotes the manual hosted-demo acceptance exercise.
