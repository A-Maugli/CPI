# CPI v1 integration test report — P6

Date: 2026-12-05 (UTC). Repository: https://github.com/A-Maugli/CPI. Branch: `consolidation`.
Tested local baseline: `bf27cb818db0117ca3f3d985b580a79c41ed62a0` (`28_CPI.zip`).

## Scope and evidence

P6.1–P6.8 acceptance checks passed as reported by the developer in the project conversation. This report consolidates those terminal outputs, manual confirmations and explorer excerpts; it is not an independent rerun of the live tests. The archive identifier and source-level assertions were inspected during report preparation. P6.7 covers the earlier public deployment, not the tested local revision. No merge or deployment is authorized by this report.

CPI v1 verifies Concordium account-control continuity. Bob retains the Proton recovery decision. The tests use simulated recovery notification timestamps, not actual Proton notifications or completed Proton recovery. They do not establish natural-person identity, challenge non-reuse, or the original IDP-based recovery vision.

## P6.1 — Source and automated regression tests

Developer environment: Node.js v24.22.3, npm 12.2.1, Firebase CLI 15.37.0, MSYS2 UCRT64. Clean branch synchronized with origin at the baseline commit.

- `npm ci`: 79 packages added, 80 audited; `npm audit`: zero reported vulnerabilities.
- `npm test`: 48 passed, zero failed (14 verifier, 7 MCP adapter, 1 SDK ByteArray, 14 HTTP API, 12 wallet session). The SDK fixture verifies 112-byte serialization.
- `npx --no-install vite build`: Vite 8.4.0, 293 modules transformed; successful build in 435 ms. This builds the local demo, not Firebase Hosting.
- `git status` and `git diff --check`: clean.

Earlier editing-environment run: Node.js v22.16.0, 47 passes and one load failure due to missing `@concordium/web-sdk`. The developer's complete 48/48 run resolves that environment-specific coverage gap. Audit results are point-in-time findings, not a security guarantee.

## P6.2 — Local Web Demo

Run `npm run dev` and `npm run api`. The developer confirmed wallet connection/disconnection, independent five-section inputs, challenge generation, real TX1/TX2 submissions and wallet-free Bob verification. Disconnect disables submission buttons; lookup remains available without a wallet. No automatic cross-role copying is required. The connected-account warning is retained.

### Shared live Testnet fixture

| Field | Value |
|---|---|
| Account | `4rjwyvh1DB2vVJgKogi6BQNUDTFHEfohhA1d8dNex2StgBgYSe` |
| TX1 | `c7b751b104c91836164e3d69dd1e5889f0718c07fc53505eba80148da1951299` |
| TX1 block height | 51685827 |
| TX1 block hash | `98dfa7f4605951e82242a96c7d823d6fccd4e835bd310a832b3941e2bccc2698` |
| TX1 UTC | `2026-12-05T00:33:13.341Z` |
| Simulated notice UTC | `2026-12-05T00:34:00.001Z` |
| Challenge | `269e00648bbf0a5df21359cc74bf4bfa59c58af9d99b48677263174f908f0289` |
| TX2 | `3a826ba6516ab26a05b4b4301b393b4f0f117b712fb1c283bfea24ac333e384c` |
| TX2 block height | 51685897 |
| TX2 block hash | `3f84c2f41be5285d169406e68f2cd461dbf7112a024ebdf18914c8cd2edec455` |
| TX2 UTC | `2026-12-05T00:35:33.341Z` |

Both transactions finalized successfully, type `registerData`, same sender. TX1 payload is UTF-8 `CPI:V1:REGISTER` (`4350493a56313a5245474953544552`); TX2 is UTF-8 `CPI:V1:RECOVER:` followed by the exact challenge above. Submission checks matched sender, type and payload. TX1 precedes the simulated notice by 46.660 s; TX2 follows it by 93.340 s.

| Verification case | Result |
|---|---|
| Correct inputs | `verified: true`, all 12 checks true |
| Challenge last character changed from `9` to `a` | `verified: false`, `recovery_payload` only |
| Correct challenge, notice `2026-12-05T00:36:00.001Z` | `verified: false`, `recovery_after_notification` only |
| Wrong challenge and later notice | Both checks fail, no other failures |

The web double-negative used `2026-12-06T00:34:00.001Z`. A failed Utility lookup was traced to an extra hex character in a pasted transaction ID, not a wallet or lookup defect. Corrected lookup and connected-account TX1 check passed.

The twelve checks are `registration_finalized`, `recovery_finalized`, `registration_success`, `recovery_success`, `registration_type`, `recovery_type`, `registration_payload`, `recovery_payload`, `same_sender`, `registration_before_notification`, `registration_before_recovery`, and `recovery_after_notification`.

## P6.3 — Local HTTP API

Base URL: `http://127.0.0.1:3001/api`. Ten developer-reported curl checks passed using the shared fixture.

| Request / case | Observed result |
|---|---|
| GET `/transaction/$TX1` | 200, exact evidence |
| GET `/transaction/$TX2` | 200, exact evidence |
| GET `/transaction/$TX1/wait?sender=$ACCOUNT` | 200, verified, three submission checks |
| GET `/transaction/$TX2/wait?sender=$ACCOUNT&kind=recovery&challenge=$CHALLENGE` | 200, verified, three submission checks |
| POST `/recovery/verify`, correct inputs | 200, verified, 12 checks |
| POST, wrong challenge | 200, false, `recovery_payload` |
| POST, later notice | 200, false, `recovery_after_notification` |
| POST, both errors | 200, false, both checks |
| POST, challenge `1234` | 400, invalid challenge |
| GET, TX1 with extra `E` | 404, unknown API endpoint |

Responses reported `Cache-Control: no-store`. A negative evidence result is not a transport error. Invalid input and backend failures are distinct from a valid negative result.

## P6.4 — Local STDIO MCP

`npx @modelcontextprotocol/inspector node src/mcp.mjs`. Server `cpi-recovery-verifier`, version `1.0.0`; tool `verify_recovery_evidence`. Four inputs; read-only, non-destructive, idempotent and open-world annotations confirmed.

Eight manual checks passed: discovery, positive evidence, wrong challenge, later notice, both errors, invalid challenge, missing timezone, and identical TX1/TX2. Invalid requests were rejected at the schema or tool boundary. Structured/text consistency was not independently inspected on the wire; the source test in `test/test_mcp_recovery.mjs` explicitly asserts `assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent)` for a positive adapter response, covered by P6.1.

## P6.5 — Firebase source preparation

`(cd functions && npm ci && npm audit)`: 234 packages added, 235 audited, zero reported vulnerabilities. Warnings: deprecated `node-domexception@1.0.0`; blocked postinstall scripts for `@firebase/util@1.15.3` and `protobufjs@7.6.6`. No additional scripts were approved; the emulator subsequently worked. These warnings remain relevant to future clean installations.

`node scripts/prepare-firebase.mjs` generated eight byte-identical copies, confirmed by `cmp`: `mcp.mjs`, `mcp_recovery.mjs`, `verify_recovery.mjs`, `recovery_protocol.mjs`, `validation.mjs`, `transaction_evidence.mjs`, `get_transaction_evidence.mjs`, `testnet_client.mjs`. Git remained clean. Generated copies are not authoritative sources.

## P6.6 — Firebase Emulator Streamable HTTP MCP

`firebase emulators:start --only functions --project cpi-recovery-verifier` on Node.js 24. Endpoint `http://127.0.0.1:5001/cpi-recovery-verifier/europe-west1/mcp`. Eight Inspector checks corresponding to P6.4 passed over Streamable HTTP. Two additional curl checks passed:

- POST with `Origin: https://example.com`, JSON `{}`: 403 `Forbidden origin` (01:25:08 UTC).
- POST with a JSON padding string of 20,000 characters: 413 `Request body too large` (01:25:31 UTC).

Other Firebase services were not emulated. Origin filtering is not authentication; the raw-body size guard runs after framework parsing and is not comprehensive denial-of-service protection.

## P6.7 — Pre-deployment public baseline

The developer confirmed eight corresponding MCP checks and accessibility of the landing page and Agent Card (10/10) on the existing public deployment:

- MCP: https://europe-west1-cpi-recovery-verifier.cloudfunctions.net/mcp
- Hosting: https://cpi-recovery-verifier.web.app/
- Agent Card: https://cpi-recovery-verifier.web.app/.well-known/agent-card.json

The exact deployed source revision was not established. These results do not verify deployment of the consolidated baseline. Public acceptance must be repeated after P7 deployment.

## P6.8 — Agent Registry, Agent Card and Transaction Signer

Agent 1699, token address `JyP9WxqBAcnCGY2zmTP5y`, owner `45JCz4iE6SbBvXkpm8cZvCDcedeN3tg4o9LbqFrCu7MeVBRsyM`. Testnet CIS-8004 contract `12802,0`, CIS-8 contract `12801,0`.

Local and downloaded Agent Card were byte-identical. SHA-256: `91fabde791095610e7d45fabe4824693c63aeecc3a2e65c947724123380d4f82`. Badge endpoint https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9WxqBAcnCGY2zmTP5y returned HTTP card status 200, Active, matching owner, URI and hash, all 14 boolean checks true, `badge_embedding: extension`, `badge_valid: true`, `issues: []`, before and after the administrative transactions.

Signer served locally with `npx vite --host 127.0.0.1 --port 5174 --strictPort`, path `/tools/concordium-mcp-signer/`. Wallet connection succeeded after correcting the extension allowlist. Both 43-byte and 112-byte previews reported `serialization_verified: true`. The 112-byte preview used `ByteArray` schema `HnAAAAA=`; the 43-byte preview used `HisAAAA=`. The developer confirmed that editing the input after confirmation clears the preview, resets the checkbox and disables Sign & Send. No transaction was submitted during that invalidation test.

### Administrative transactions

Both are Testnet `CIS-8004.setAgentURI` updates for token `a306000000000000` (1699), from the registered owner. Both finalized with `success: true`, and the developer supplied CCDExplorer decoded inputs and `CIS-8004.uri_updated` event excerpts.

| Field | TX-A | TX-B |
|---|---|---|
| Purpose | Accidental submission of earlier builder output | Deliberate full-path test |
| URI input | `None` | `Some(Agent Card URL)` |
| Hash input | `Some(original hash)` | `Some(original hash)` |
| Prepared parameter length | 43 bytes | 112 bytes |
| Block height | 51688165 | 51688925 |
| UTC | 2026-12-05T01:51:09.341Z | 2026-12-05T02:16:29.341Z |
| Event URI | Present (abbreviated by explorer) | Present (abbreviated by explorer) |
| Event metadata | Original hash | Original hash |
| Post-transaction badge | Valid | Valid |

TX-A: `1b9f345cb080aacb2d93b473f84563359e76b6796f7f65bf0c1efe5e80cd9129` ([explorer](https://ccdexplorer.io/testnet/transaction/1b9f345cb080aacb2d93b473f84563359e76b6796f7f65bf0c1efe5e80cd9129)). Block hash `d79150263c8d31af6c201d970fd915e37bb838ac29b0adba222b6a54f2c00ca7`.

TX-B: `3c8a7291ad3f64f6eaaa14fbfade3978043b5a61052d146f6a2d46e9a922a843` ([explorer](https://ccdexplorer.io/testnet/transaction/3c8a7291ad3f64f6eaaa14fbfade3978043b5a61052d146f6a2d46e9a922a843)). Block hash `48a4c29062ec1ee4c6fe4e6e2ec262ab67ea4c343e10ee02d9bba56f93535b21`.

Prepared binary fixtures:

```text
TX-A: 08a306000000000000000191fabde791095610e7d45fabe4824693c63aeecc3a2e65c947724123380d4f82
TX-B: 08a306000000000000014100000068747470733a2f2f6370692d7265636f766572792d76657269666965722e7765622e6170702f2e77656c6c2d6b6e6f776e2f6167656e742d636172642e6a736f6e0191fabde791095610e7d45fabe4824693c63aeecc3a2e65c947724123380d4f82
```

TX-B builder input: `network: testnet`, `token_id: 1699`, `agent_uri: https://cpi-recovery-verifier.web.app/.well-known/agent-card.json`, `metadata_hash_hex` as above, `sender` as above. The recovered historical builder output and signer preview matched; a fresh builder invocation was recommended but its output was not separately supplied. Do not claim current builder-version verification. The live diagnostic `npm run test:transaction -- <hash>` confirms finalization and execution, not raw contract parameters; explorer excerpts provide decoded input/event evidence, not independent raw-event decoding.

## Open observations and security boundaries

- OBS-01 — Blind signing: the developer observed hexadecimal signing data rather than a sufficiently interpretable transaction preview in the Browser Wallet. CPI preview and serialization checks do not prove semantic agreement between untrusted `parameter_json` and binary input, nor protect against all tampering between preview and approval.
- OBS-02 — Wallet account/origin handling: a reconnect returned an authorized account different from the selected wallet account; the developer observed the first account in the allowlist. Two `127.0.0.1` allowlist entries were visually indistinguishable by port; granting permission in the second enabled signer connection. Internal selection and origin-keying algorithms were not verified. Local disconnect does not revoke wallet permissions. Account/network preflight and event invalidation do not eliminate every approval-time race.
- OBS-03 — Possible CIS-8004 specification discrepancy: TX-A supplied `agent_uri: None`, yet the decoded event retained an URI and subsequent badge verification returned the original URI. The conversation identified a possible conflict with the draft [CIS-8004 specification](https://proposals.concordium.com/CIS/cis-8004.html), which was reported to describe absent values as clearing previous values. The exact specification revision, deployed module source and raw event decoding remain unverified in this report. This is an observation, not a confirmed contract defect. TX-B explicitly supplied both fields and preserved the valid state; it does not resolve the semantics of `None`.
- The verifier uses caller-supplied notice time and does not authenticate Proton notifications or consume challenges. Timestamp parsing retains JavaScript calendar normalization behavior; full SDK account validation and alias policy remain outside this phase. Public MCP access is not authenticated by Origin filtering. No comprehensive penetration, load, or browser compatibility testing is claimed.

## P6 acceptance and P7 gate

P6.1–P6.8: PASS within the reported scope. P6.9: this documentation is pending developer review and commit. No functional change is proposed. P7 must review the final source, consolidate branches, deploy Functions and Hosting separately with authorization, repeat public MCP positive/negative/error and HTTP guard checks, verify the published Agent Card byte-for-byte and check the registry badge. Record the deployed revision and actual post-deployment results before claiming release acceptance.

## P7 — Release deployment and acceptance (2026-12-05)

Deployed source revision: `d2599a88c70f0a6568bdc83866d0c1ea12a24e2b` (P6.9 documentation included). The following results are based on developer terminal output and manual test confirmations, not independent cloud attestation.

| Stage | Result and evidence |
|---|---|
| P7.1 Source review | No new release blocker reported; targeted review, not an independent security audit. |
| P7.2 Git consolidation | Fast-forward `main` from `0e887c4` to `d2599a8`; 18 commits; push successful. Local and remote main and consolidation matched. 48/48 tests passed on main, including 112-byte serialization; zero failures or skips. |
| P7.3 Functions | Explicit project `cpi-recovery-verifier`; Node.js 24.22.3, npm 12.2.1, Firebase CLI 15.37.0. Clean install and audit reported zero vulnerabilities, with the same P6.5 warnings. Eight generated modules matched their sources. Cloud update succeeded: `mcp`, second generation, HTTPS, europe-west1, 256 MiB, nodejs24. |
| P7.4 Hosting | Five files uploaded; version finalized and released. Landing page displayed in browser. Published Agent Card matched local bytes and registered hash. |
| P7.5 Public MCP | All eight Inspector checks passed on the newly deployed public endpoint: discovery, positive (12/12 checks), wrong challenge, later notice, both errors, invalid challenge, missing timezone, identical transaction IDs. Reused P6 evidence and simulated notice. |
| P7.6 HTTP guards | 403 `Forbidden origin` at 02:59:30 UTC; 413 `Request body too large` at 02:59:44 UTC, using the P6.6 request fixtures. |
| P7.7 Registry | Automated Bash/Node assertions passed: local hash, downloaded card byte equality, token 1699, Testnet, owner, Active status, URI, metadata hash, all 14 boolean checks, extension embedding, valid badge and empty issues. |

Deployment commands: `firebase deploy --only functions --project cpi-recovery-verifier` and `firebase deploy --only hosting --project cpi-recovery-verifier`. The CLI reported Cloud Run URL `https://mcp-w7bxle2rba-ew.a.run.app`; the existing public MCP URL in P6.7 remains the documented and tested interface. No new blockchain transaction was required in P7. The Agent Card SHA-256 remains `91fabde791095610e7d45fabe4824693c63aeecc3a2e65c947724123380d4f82`.

### Acceptance scope and remaining work

P7.1–P7.7 passed within the reported scope. Functional release acceptance is supported by the recorded results. P7.8 documentation commit and proposed annotated `v1.0.0` tag remain pending at the time of writing. The proposed tag targets the deployed revision, not this subsequent documentation change. No redeployment is needed for this documentation-only update.

The P6 open observations and security boundaries remain applicable. Public hosting is a deployment of the Testnet demonstration, not proof of production-grade identity recovery. The tests do not establish authentic Proton notification handling, challenge consumption, natural-person identity, comprehensive DoS resistance, or semantic safety of arbitrary wallet transactions. Registry results rely on the registry verification service. Future work proposed for P8: automate repeatable API, MCP, HTTP guard, Agent Card and badge checks with explicit failure exit codes and no deployment or signing side effects. P8 is not a release prerequisite or an implemented feature.

## Hosted-demo candidate — December 5, 2026

Source: developer archive `34_CPI.zip` (TAR content despite extension; no Git revision supplied). The previous P7 release remains the public baseline. The candidate adds a Vite production build at `/demo/`, same-origin MCP for Bob, and a read-only `demoTransactions` HTTPS function for transaction lookup and finalization. The MCP tool contract and Agent Card bytes are unchanged.

Developer-reported environment: Node.js 24.22.3, npm 12.2.1, Firebase CLI 15.37.0, Windows Git Bash. Initial emulator invocation failed with `ERR_REQUIRE_ASYNC_MODULE`; moving dynamic imports into `startLocalApi()` removed top-level await from `demo_api.mjs`. The developer confirmed module loading and emulator operation after regenerating Firebase sources.

| Check | Recorded result |
|---|---|
| Automated tests after fix | 51/51 passed (developer report) |
| Vite production build | Successful (developer log) |
| Hosting rewrites | `/mcp` POST 200/202/200; transaction lookup/wait HTTP 200 (emulator log) |
| New Testnet TX1/TX2 | Finalized; wait function execution approximately 4.76 s / 4.44 s |
| Bob positive verification | 12/12 checks passed (developer UI report) |
| Manual negative and disconnected-wallet checks | Seven acceptance cases marked complete by developer; individual negative outputs not retained here |
| Local Vite/API regression | Existing transaction and Bob verification reported checked |
| Public candidate deployment | Pending |

TX1: `5ea9525735b2602f9f97f581ff93aec9d6f0ef52f62212c81b49bb242579ad5f` (2026-12-05T15:57:00.604Z). TX2: `fe83a1c36da4c6abe93a3d4b20bfa82bcf8f9f9585ab97863bca81a926cd2288` (2026-12-05T15:58:06.604Z). Challenge: `ec510f3b035143c1765be359a13833ca906712ce4932c53a2253c0e6384d1ba3`. Caller-supplied notice time: `2026-12-05T15:57:10.001Z`; not authenticated Proton evidence.

Consolidation review: all nine generated Firebase modules matched canonical sources; Agent Card SHA-256 matched the P7 hash. Node.js 22.16.0 review environment: 50 tests passed, one test file failed to load because `@concordium/web-sdk` was not installed. No independent full SDK, browser, emulator or cloud rerun is claimed. No runtime source changes were made in this documentation pass.

Before public acceptance: integrate the candidate into Git, run clean installs and regression tests, deploy Functions then Hosting with authorization, verify the landing page and `/demo/`, repeat positive/negative MCP and transaction checks, HTTP guards, Agent Card byte comparison and registry badge checks. Record the deployed commit. Public endpoints have resource limits but no authentication or comprehensive abuse protection; challenge reuse and authentic Proton notification verification remain outside scope.

### Git integration regression — December 5, 2026

The consolidated hosted-demo candidate was integrated into `feature/hosted-demo`, based on commit `a089b61`.

Developer-reported results:

- Clean dependency installation: successful for both packages.
- Automated regression tests: 51/51 passed.
- Vite production build: successful.
- Firebase deployment source preparation: all nine modules copied.
- Firebase module loading: successful; both `demoTransactions` and `mcp` exported.
- Firebase Emulator regression: all seven manual acceptance checks passed, including positive and negative MCP verification and verification without a connected wallet.

Public deployment and acceptance were pending at this historical checkpoint; see P8 below.

## P8 — Hosted-demo public acceptance (2026-12-05)

Evidence source: developer terminal logs, manual checklist confirmations, Cloud Run request records and the supplied verification JSON. No independent live rerun is claimed. Tested application baseline: merge `7e79e83`; final Hosting link-only fix `99ac68f` (archive commit `99ac68fb1a46891e2181c93f3d51bed9b6222314`). Node 24.22.3, npm 12.2.1, Firebase CLI 15.37.0. Clean installs and 51/51 tests passed before deployment; both npm installs reported zero known vulnerabilities at that time. Hosting build succeeded; the same bundle filename was reported after the link fix (not a byte comparison).

### Deployment and endpoint checks

- `demoTransactions` created, then `mcp` updated, then Hosting deployed; all reported successful. Hosting redeployed after the two footer links were corrected.
- Direct transaction GET: HTTP 200; malformed path `/api/transaction/invalid`: HTTP 404; foreign Origin: HTTP 403; POST `/api/recovery/verify`: HTTP 404. These are observed statuses, not hypothetical expectations.
- Public MCP regression: six developer-confirmed checks passed (initialize without Origin, initialize with Hosting Origin, reject foreign Origin, Inspector connect/list tools, positive verification, wrong-challenge verification). Individual response bodies were not retained.

### Revised manual acceptance checklist

| # | Criterion | Result |
|---|---|---|
| 1 | Landing page loads | PASS |
| 2 | Demo link works | PASS |
| 3 | GitHub links point to main (after fix) | PASS |
| 4 | Wallet connects | PASS |
| 5 | Existing transaction lookup | PASS |
| 6 | New TX1 signed/submitted | PASS |
| 7 | TX1 finalized | PASS |
| 8 | Fresh 32-byte challenge generated | PASS |
| 9 | New TX2 signed/submitted | PASS |
| 10 | TX2 finalized | PASS |
| 11 | Bob positive verification (12/12 checks) | PASS |
| 12 | Wrong challenge rejected | PASS |
| 13 | Notice before TX1 rejected | PASS |
| 14 | Notice after TX2 rejected | PASS |
| 15 | Swapped TX IDs rejected | PASS |
| 16 | Invalid TX ID rejected | PASS |
| 17 | Verification without connected wallet | PASS |
| 18 | Public transaction backend receipt (Cloud Run log) | PASS |
| 19 | Public MCP backend receipt (Cloud Run log) | PASS |
| 20 | Functional independence from local API/Vite/emulator (all stopped) | PASS |

20/20 revised criteria passed. Items 1–17 are developer-confirmed functional checks; individual negative outputs were not retained. Items 18–20 replace the original DevTools network checks because Chrome reported `NET::ERR_INTERNET_DISCONNECTED` with DevTools open, including after disabling Backpack. Root cause remains unknown. Backend logs and successful operation with all local servers stopped establish public service use and functional independence, not absence of every possible localhost request.

### Sanitized Cloud Run request evidence

| UTC | Service / revision | Method and backend path | Status | Latency |
|---|---|---|---|---|
| 17:43:29.029645 | mcp / mcp-00003-suy | POST /mcp | 200 | 0.006783430 s |
| 18:05:08.494835 | demotransactions / demotransactions-00001-keh | GET /api/transaction/4d5dabfbbb782fc37acf45805284d28ae6a282686475a950fecddc81ac7726ae | 200 | 7.870609968 s |

Both request records contain referer `https://cpi-recovery-verifier.web.app/demo/` and region `europe-west1`. The transaction request coincided with instance startup; exact cold-start contribution was not measured. HTTP 200 alone does not establish JSON-RPC method or verification success. Personal and infrastructure identifiers from raw logs are omitted.

### Reproducible positive verification

See [production-test-evidence.json](production-test-evidence.json) for the developer-supplied input and complete result. TX1 finalized at 17:37:18.604 UTC, caller-supplied notice time 17:38:00.604 UTC, TX2 finalized at 17:38:14.604 UTC. All twelve checks true; no failed checks. The notice time is not authenticated Proton evidence. The example challenge is public and must not be reused for a real recovery decision.

### Remaining limitations

Post-hosted-deployment Agent Card byte comparison and registry badge recheck are not recorded; the local card is unchanged from P7. These are outstanding checks before final release publication. The 20/20 checklist does not include them. No proof of natural-person identity, challenge consumption, authentic Proton recovery, comprehensive abuse resistance or Mainnet readiness is claimed. The previously proposed automated public acceptance suite remains unimplemented.

cat >> docs/INTEGRATION_TEST_REPORT.md <<'EOF'

## P9 - Final v1.1.0 Release Validation

Date: 2026-12-05

Release candidate baseline: commit `99ac68f`, with
documentation and package version metadata updates.

### Automated regression and build validation

- Root dependency installation: PASS (79 packages).
- Functions dependency installation: PASS (234 packages).
- npm audit: zero reported vulnerabilities in both packages.
- Automated regression tests: 51/51 PASS.
- Failed, skipped and cancelled tests: 0.
- Test duration: 1654.421 ms.
- Vite 8.4.0 production build: PASS (294 modules, 377 ms).
- Generated JavaScript bundle: `index-Z9n90THY.js`.
- Bundle size: 43.43 kB (14.11 kB gzip).
- Firebase source preparation: 9/9 modules copied.
- Firebase Function module loading: PASS.
- Expected exports: `demoTransactions`, `mcp`.

Previously observed dependency deprecation and blocked
postinstall script warnings remain unchanged.
No dependency upgrades or additional script permissions
were introduced for this release.

The matching bundle filename and reported size are
consistent with unchanged application code, but do not
constitute a byte-for-byte bundle comparison.

### Public Agent Card integrity

- Public Agent Card retrieval: PASS.
- Local and hosted SHA-256 comparison: PASS.
- Direct byte-for-byte comparison using cmp: PASS.
- SHA-256:
  `91fabde791095610e7d45fabe4824693c63aeecc3a2e65c947724123380d4f82`

### Concordium Agent Registry verification

- Network: testnet.
- Token ID: 1699.
- Token address: `JyP9WxqBAcnCGY2zmTP5y`.
- On-chain status: Active.
- Agent Card HTTP status: 200.
- Boolean verification checks: 14/14 PASS.
- Badge embedding: extension.
- Badge valid: true.
- Reported issues: 0.
- On-chain metadata hash matches the public and local
  Agent Card SHA-256.

No Agent Card modification or registry update is required.

### Release acceptance conclusion

The v1.1.0 release candidate passed the final regression
and registry integrity checks.

The previously recorded P8 production acceptance result
remains 20/20 under the revised acceptance criteria.

The application source code and dependency versions
remain unchanged from the tested hosted demo baseline.
No additional Firebase deployment was performed for
the documentation and package metadata updates.

These results do not constitute a comprehensive security
audit or proof of natural-person identity. All documented
CPI v1 protocol limitations remain applicable.
EOF
