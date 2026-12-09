/**
 * src/mcp_recovery.mjs
 *
 * Purpose: Translate CPI verifier results and errors into MCP tool responses.
 * Called by: Called by the tool handler in mcp.mjs; test/test_mcp_recovery.mjs injects a
 *     lookup as the second argument.
 * Dependencies / behavior: Uses verify_recovery.mjs. Failed evidence is a normal result;
 *     known validation errors and sanitized lookup errors are MCP tool errors.
 */

import { verify_recovery } from "./verify_recovery.mjs";
import { CpiValidationError } from "./validation.mjs";

/**
 * MCP-facing adapter. The second argument is only for deterministic offline tests;
 * production always uses the Concordium Testnet lookup in verify_recovery().
 *
 * A failed evidence check is a normal result (verified:false), not an MCP error.
 * Invalid requests and unavailable blockchain lookups are tool errors.
 */
export async function callRecoveryVerifier(args, getTransaction = null) {
    try {
        const result = await verify_recovery(
            args.registration_tx_id,
            args.recovery_tx_id,
            args.challenge,
            args.recovery_notification_time,
            getTransaction
        );
        return {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result
        };
    } catch (error) {

        const invalid = error instanceof CpiValidationError;

        const message = invalid
            ? error.message
            : "Concordium Testnet lookup unavailable; verification not completed";

        if (!invalid) {
            console.error(
                "CPI MCP verification error: internal verification failure",
                {
                    name: error?.name ?? "UnknownError",
                    message: error?.message ?? String(error),
                    code: error?.code ?? null,
                    stack: error?.stack ?? null
                }
            );
        }

        return {
            isError: true,
            content: [{ type: "text", text: message }]
        };
    }
}
