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
    B->>B: Generate fresh random challenge; retain sent message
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

The **agent's own Concordium Registry badge** is a distinct, parallel trust check: clients verify who operates CPI before accepting its reports. Alice's TX1/TX2 prove control continuity of Alice's account, not the agent's identity.

## Implementation plan

- `src/chain/`: network-specific transaction lookup and normalization, exact sender-address comparison (aliases deferred).
- `src/verify/`: pure validation rules.
- `src/agent/`: MCP-accessible `verify_recovery` tool and agent metadata.
- `examples/`: sanitized test inputs, sample verification report.

These are **planned modules**, not implemented in this initial specification repository.
