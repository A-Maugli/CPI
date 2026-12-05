# CPI Recovery Verification MCP tool (Testnet)

The CPI MCP server wraps the **existing** `verify_recovery()` implementation; it is not a second verifier. It uses Concordium Testnet gRPC directly. No API/Vite process or Browser Wallet is needed for this server.

## Install and run

From the CPI repository directory:

```bash
npm ci
npm test
npm run mcp
```

The final command runs an MCP **stdio** process waiting for a client. It is not a web server; no URL is displayed and stdout must stay free of logging. End with Ctrl+C.

### MCP Inspector

```bash
npx @modelcontextprotocol/inspector node src/mcp.mjs
```

In Inspector: Connect → Tools → `verify_recovery_evidence`, enter:

```json
{
  "registration_tx_id": "7439a3b23f57a26cdce323c7eb2a5faa1a31eac2ccce0cf65785d824697cccf0",
  "recovery_tx_id": "02e1babb8d58d62030facf40bec33de23693b2f93a4c137e0ce2fad893fbc57d",
  "challenge": "5252f02fc5dd938efcc86a67980b98165bf687eaf900d7ed0f512f601c3c026a",
  "recovery_notification_time": "2026-12-02T15:50:04.605Z"
}
```

Expect `verified:true`, 12 successful checks and no failed checks, provided Testnet lookup is available. The notification timestamp is **simulated** for this reproducible test and is **supplied by Bob** in real operation; it is not authenticated by CPI.

### Optional VS Code client configuration

Depending on your VS Code MCP configuration, add a local stdio entry to `.vscode/mcp.json` (use an **absolute** `cwd` or `args` path when launching from another directory):

```json
{
  "servers": {
    "cpi-recovery": {
      "type": "stdio",
      "command": "node",
      "args": ["src/mcp.mjs"]
    }
  }
}
```

Use the inspector first, to separate server issues from client configuration.

## Security and protocol boundaries

- This server is strictly read-only; it cannot connect a wallet, sign, register transactions, or approve Proton recovery.
- A valid result proves an exact transaction/challenge/account match **under caller-provided notification time**, not that Proton issued an authentic recovery notification.
- The verifier does not attest a natural person's identity and does not guarantee challenge freshness or single-use.
- Failed blockchain evidence returns `verified:false`; invalid input or RPC failure returns an MCP tool error.
- Both STDIO and the public Streamable HTTP endpoint expose the same tool and shared verification engine.
- Agent identity and badge verification are separate from user recovery evidence.

## Public Streamable HTTP service

Start `npx @modelcontextprotocol/inspector`, select Streamable HTTP, and connect to:

`https://europe-west1-cpi-recovery-verifier.cloudfunctions.net/mcp`

List tools, select `verify_recovery_evidence`, and use the same example arguments above. No local API, Vite process, wallet, or Proton credentials are required. The endpoint is a protocol service, not an ordinary browser page.

The service is anonymous and read-only; it has no dedicated application-level rate limiter. See [deployment guide](DEPLOYMENT.md) for operational controls.

CPI is registered as Testnet Agent #1699. [Public Agent Card](https://cpi-recovery-verifier.web.app/.well-known/agent-card.json) · [Independent badge verification](https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9WxqBAcnCGY2zmTP5y). No A2A server is implemented.

## Consolidated local acceptance example (P4)

The developer reported successful local web and STDIO checks with the P4 Testnet workflow. The following notification time is simulated; no real Proton recovery is claimed.

```json
{
  "registration_tx_id": "653f1c4aa86e9dbf837963d1cc00b1ef68e186655bfdd03b529547df49f3628f",
  "recovery_tx_id": "e3f495da329e90f072049cc774e18d0ff8b985f36f724fde429af269d2ae41b5",
  "challenge": "24d5ee7965cd24087978c94ff31b4913c4a6122b3540a922b8246edd9d3a48e7",
  "recovery_notification_time": "2026-12-04T23:22:00.605Z"
}
```

For reproducible negative checks, change the last challenge character to `8` (expected `recovery_payload` failure), or set the notification time to `2026-12-04T23:23:00.605Z` (expected `recovery_after_notification` failure). These specific mutations are suggested test inputs, not separately recorded executions. Repeat against the consolidated emulator and public deployment during P6/P7.
