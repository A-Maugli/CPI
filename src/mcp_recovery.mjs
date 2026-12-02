import { verify_recovery } from "./verify_recovery.mjs";

/**
 * MCP-facing adapter. The fifth argument is only for deterministic offline tests;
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
        console.error("CPI MCP verification error:", error);
        // Never include sensitive stack traces or arbitrary remote exception details.
        const invalid = /^(Invalid|Registration and recovery|Challenge must|Recovery notice time)/.test(error?.message ?? "");
        const message = invalid ? error.message : "Concordium Testnet lookup unavailable; verification not completed";
        return {
            isError: true,
            content: [{ type: "text", text: message }]
        };
    }
}
