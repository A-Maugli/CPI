/**
 * src/verify_recovery.mjs
 *
 * Purpose: Core deterministic CPI v1 recovery evidence verifier.
 * Called by: Called by api.mjs and mcp_recovery.mjs; tests inject transaction lookup
 *     functions.
 * Dependencies / behavior: Uses recovery_protocol.mjs and dynamically imports
 *     get_signer.mjs for live lookups. Evaluates twelve checks against TX1, TX2, Bob’s
 *     challenge and caller-supplied notice time; does not authorize recovery or prove
 *     human identity.
 */

import { REGISTER_PAYLOAD, recoveryPayload, textHex } from "./recovery_protocol.mjs";

const TX_ID = /^[0-9a-fA-F]{64}$/;

/**
 * Stateless CPI v1 recovery verification.
 *
 * Bob supplies trusted notice timestamp + the fresh challenge he generated.
 * getTransaction is injectable for offline tests; production uses get_signer.
 *
 * Returns checks and evidence; NEVER performs Proton recovery or claims that
 * the challenge has not previously been used.
 */
export async function verify_recovery(
    registrationTxId,
    recoveryTxId,
    challenge,
    recoveryNoticeTime,
    getTransaction = null
) {
    if (typeof registrationTxId !== "string" || !TX_ID.test(registrationTxId)) {
        throw new Error("Invalid registration transaction ID");
    }
    if (typeof recoveryTxId !== "string" || !TX_ID.test(recoveryTxId)) {
        throw new Error("Invalid recovery transaction ID");
    }
    if (registrationTxId.toLowerCase() === recoveryTxId.toLowerCase()) {
        throw new Error("Registration and recovery transactions must be different");
    }
    const expectedRecoveryHex = textHex(recoveryPayload(challenge));
    if (typeof recoveryNoticeTime !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(recoveryNoticeTime) ||
        !Number.isFinite(Date.parse(recoveryNoticeTime))) {
        throw new Error("Recovery notice time must be an ISO 8601 timestamp with timezone");
    }
    const noticeMillis = Date.parse(recoveryNoticeTime);

    if (!getTransaction) {
        ({ get_signer: getTransaction } = await import("./get_signer.mjs"));
    }

    const [registration, recovery] = await Promise.all([
        getTransaction(registrationTxId), getTransaction(recoveryTxId)
    ]);
    const validRegistrationTime = Date.parse(registration?.block_timestamp);
    const validRecoveryTime = Date.parse(recovery?.block_timestamp);

    const checks = {
        registration_finalized: registration?.status === "finalized",
        recovery_finalized: recovery?.status === "finalized",
        registration_success: registration?.success === true,
        recovery_success: recovery?.success === true,
        registration_type: registration?.transaction_type === "registerData",
        recovery_type: recovery?.transaction_type === "registerData",
        registration_payload: registration?.registered_data_hex?.toLowerCase() === textHex(REGISTER_PAYLOAD),
        recovery_payload: recovery?.registered_data_hex?.toLowerCase() === expectedRecoveryHex,
        same_sender: typeof registration?.sender === "string" && registration.sender.length > 0 &&
            registration.sender === recovery?.sender,
        registration_before_notification: Number.isFinite(validRegistrationTime) && validRegistrationTime < noticeMillis,
        registration_before_recovery: Number.isFinite(validRegistrationTime) &&
            Number.isFinite(validRecoveryTime) && validRecoveryTime > validRegistrationTime,
        recovery_after_notification: Number.isFinite(validRecoveryTime) && validRecoveryTime > noticeMillis
    };
    return {
        verified: Object.values(checks).every(Boolean),
        network: "testnet",
        registration_tx_id: registrationTxId,
        recovery_tx_id: recoveryTxId,
        registered_account: registration?.sender ?? null,
        recovery_account: recovery?.sender ?? null,
        registration_timestamp: registration?.block_timestamp ?? null,
        recovery_timestamp: recovery?.block_timestamp ?? null,
        recovery_notification_time: recoveryNoticeTime,
        checks,
        failed_checks: Object.entries(checks).filter(([, value]) => !value).map(([name]) => name),
        explanation: "Evidence of Concordium account-control continuity only; Bob decides in Proton. Not a proof of unused challenge or natural-person identity."
    };
}
