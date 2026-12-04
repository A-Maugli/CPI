/**
 * src/mcp.mjs
 *
 * Purpose: Shared CPI MCP server factory and local STDIO entry point.
 * Called by: npm run mcp starts STDIO; functions/index.mjs imports createCpiMcpServer for
 *     Streamable HTTP.
 * Dependencies / behavior: Uses MCP server SDK, Zod and mcp_recovery.mjs. Registers the
 *     read-only verify_recovery_evidence tool; importing this module does not start STDIO.
 */

import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { pathToFileURL } from "node:url";
import { TRANSACTION_ID_PATTERN, CHALLENGE_PATTERN } from "./validation.mjs";
import { callRecoveryVerifier } from "./mcp_recovery.mjs";

export function createCpiMcpServer() {
    const server = new McpServer({ name: "cpi-recovery-verifier", version: "1.0.0" });

    server.registerTool("verify_recovery_evidence", {
        title: "Verify CPI recovery evidence",
        description: "Read-only verification on Concordium Testnet of CPI v1 TX1 registration and TX2 challenge response. " +
            "Checks account-control continuity and caller-supplied Proton notice timestamp; " +
            "does NOT authenticate a Proton notification, prove human identity, prevent challenge reuse, or approve recovery.",
        inputSchema: z.object({
            registration_tx_id: z.string().regex(TRANSACTION_ID_PATTERN).describe("TX1 registration transaction hash (64 hex characters)"),
            recovery_tx_id: z.string().regex(TRANSACTION_ID_PATTERN).describe("TX2 recovery transaction hash (64 hex characters)"),
            challenge: z.string().regex(CHALLENGE_PATTERN).describe("Bob's original 32-byte random challenge, lowercase hex"),
            recovery_notification_time: z.string().describe("Bob-supplied Proton notification time, ISO 8601 with timezone (e.g. 2026-12-02T15:50:04.605Z)")
        }),
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true }
    }, (args) => callRecoveryVerifier(args));   // Do not pass MCP's second handler argument (request context)
                                                // to callRecoveryVerifier: its second parameter is a test lookup dependency.

    return server;
}

async function startStdio() {
    await serveStdio(createCpiMcpServer);
    console.error("CPI MCP server ready on stdio (Concordium Testnet, read-only)");
}

// Only start the protocol process when invoked as the entry point.
// This also permits importing the factory into tests without starting stdio.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    startStdio().catch(error => {
        console.error("CPI MCP startup failed:", error);
        process.exitCode = 1;
    });
}
