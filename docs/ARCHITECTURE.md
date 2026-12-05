# Architecture — CPI v1

```mermaid
sequenceDiagram
    participant A as Alice
    participant W as Concordium Wallet
    participant C as Concordium Testnet
    participant B as Bob / Recovery Contact
    participant P as Proton
    participant V as CPI Verifier Agent

    Note over A,B: Enrollment: Alice still has Proton mail access
    A->>W: Request CPI REGISTER data tx
    W->>C: Signed TX1 from account A
    C-->>A: Finalized TX1 ID
    A->>B: Email from original Proton address: TX1 ID
    B->>B: Retain and acknowledge TX1

    Note over A,B: Later: password reset, encrypted old data locked
    A->>P: Reset password using separate recovery method
    A->>P: Request contact-assisted data recovery
    P->>B: Genuine Proton recovery notification
    B->>B: Generate fresh random challenge and retain sent message
    B->>A: Send Bob-generated challenge through established channel
    A->>W: Request CPI RECOVER tx with challenge
    W->>C: Signed TX2 from account A
    C-->>A: Finalized TX2 ID
    A->>B: Email from restored Proton mailbox: TX2 ID
    B->>V: Verify TX1, TX2, Bob challenge, notification time
    V->>C: Read finalized transactions
    C-->>V: Chain evidence
    V-->>B: Result + evidence + limitations
    B->>P: Human decision through Proton interface
```

The **agent's own Concordium Registry badge** is a distinct, parallel trust check: clients can verify the registered owner account and metadata integrity before accepting its reports. Alice's TX1/TX2 provide evidence of control continuity of Alice's account, not the agent's identity or Alice's natural-person identity.

## Implemented software architecture

```mermaid
flowchart TD
    UI[Root index.html] --> W[wallet_registration.mjs / wallet_recovery.mjs]
    W --> D[demo_wallet.mjs: shared UI and submission checks]
    D --> WS[wallet_session.mjs: local session and preflight]
    WS --> BW[Browser Wallet: TX1 and TX2]
    BW --> C[Concordium Testnet]
    D -->|Vite /api proxy| API[demo_api.mjs]
    D -->|Hosted transaction lookup| DT[demoTransactions]
    DT --> API
    W -->|Hosted Bob: /mcp| F
    CLI[Local MCP client] -->|STDIO| MCP[mcp.mjs: shared factory]
    REM[Remote MCP client] -->|Streamable HTTP| F[Firebase functions/index.mjs]
    F --> MCP
    MCP --> A[mcp_recovery.mjs]
    A --> V[verify_recovery.mjs]
    API --> V
    API --> G[get_transaction_evidence.mjs]
    V --> G
    V --> P[recovery_protocol.mjs]
    API --> E[transaction_evidence.mjs]
    V --> E
    P --> I[validation.mjs]
    MCP --> I
    A --> I
    API --> I
    V --> I
    G --> I
    W --> I
    W --> P
    G --> N[testnet_client.mjs: gRPC]
    N --> C
    S[Local MCP Transaction Signer] -->|Owner approval| BW
```

The local transaction wait endpoint defaults to TX1 registration verification. For TX2, the browser supplies `kind=recovery` and the submitted `challenge` along with the expected `sender`. The endpoint checks finalization, execution success, sender, transaction type and exact payload; it does not establish full recovery evidence. Bob's separate `POST /api/recovery/verify` still performs all twelve checks. Both browser controllers and the local API use the shared `recovery_protocol.mjs` payload definitions.

The five local demo sections have separate inputs and outputs. No generated challenge or transaction ID is automatically copied into Bob's verification form. `demo_wallet.mjs` coordinates the shared wallet UI, public transaction lookup and submission verification; `wallet_session.mjs` keeps one in-memory account, rejects overlapping signing requests, checks the Testnet genesis hash and wallet-reported account, and invalidates the session on wallet account or network events. The wallet session is local only; it does not revoke extension permissions or cancel an already issued signing request. The public transaction lookup and Bob's challenge/verification do not require a wallet.

The submission checks and the twelve-check verifier share pure evidence predicates (`transaction_evidence.mjs`). `validation.mjs` centralizes transaction-ID and challenge rules and the recovery notice parser. The HTTP and MCP adapters distinguish intentional validation errors by type, not message text; internal lookup failures are reported without internal error details.

The local web demonstration and the public MCP service share the same verification engine, not the same HTTP server. The hosted build instead calls the MCP service directly through a same-origin Hosting rewrite. Vite selects this path at build time (`import.meta.env.PROD`). The Firebase predeploy script copies nine source modules into `functions/src/` so that the cloud entry point can import the common MCP factory. The generated directory is not authoritative source.

The hosted `demoTransactions` function uses the shared API handler with `allowRecovery: false` and a 10-second finalization wait. Both HTTPS functions are public; Origin filtering is not authentication.

The signer is a separate local administrative tool. It accepts MCP-built contract-update parameters and requests approval in the Browser Wallet; it does not participate in TX1/TX2 verification.

The public Agent Card is a static Firebase Hosting resource. Its exact bytes are bound to Testnet Agent #1699 by the CIS-8004 metadata hash. This is separate from the recovery evidence and does not attest the correctness of every verification report.

See the source file headers, [MCP guide](MCP.md), [deployment guide](DEPLOYMENT.md), and [agent registration guide](../agent-registry/AGENT_REGISTRATION.md).


## Local diagnostics and entry points

- `npm run dev` starts the Vite demonstration; `npm run api` starts `src/demo_api.mjs`.
- `npm run mcp` starts the independent STDIO MCP service (`src/mcp.mjs`).
- `npm run test:grpc` (also `npm start`) runs `test/test_grpc_connection.mjs`, a live Testnet connectivity diagnostic.
- `npm run test:transaction -- <transaction_id>` reads normalized evidence through `src/get_transaction_evidence.mjs`.
- `npm run test:register-data` builds an unsigned Register Data transaction using the existing diagnostic account. It reads a nonce but does not sign or submit a transaction. The reusable `src/register_data.mjs` helper is retained; it is not part of the browser or MCP execution path.
- `npm test` runs the automated regression suite. Live diagnostics are intentionally separate.

The wallet-reported account is not necessarily the account highlighted in the extension UI. P4 observed reconnection to an authorized account different from the highlighted account. The session checks provider-reported state, not independent extension UI state. See [security notes](SECURITY.md).
