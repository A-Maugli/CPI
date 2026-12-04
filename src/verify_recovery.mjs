/**
 * src/verify_recovery.mjs
 *
 * Purpose: Core deterministic CPI v1 recovery evidence verifier.
 * Called by: Called by demo_api.mjs and mcp_recovery.mjs; tests inject transaction lookup
 *     functions.
 * Dependencies / behavior: Uses recovery_protocol.mjs and dynamically imports
 *     get_transaction_evidence.mjs for live lookups. Evaluates twelve checks against TX1, TX2, Bob’s
 *     challenge and caller-supplied notice time; does not authorize recovery or prove
 *     human identity.
 */

import { REGISTER_PAYLOAD, recoveryPayload, textHex } from "./recovery_protocol.mjs";
import { CpiValidationError, validateTransactionId, parseRecoveryNoticeTime } from "./validation.mjs";
import { checkRegisterDataEvidence, matchesSender } from "./transaction_evidence.mjs";

/**
 * Stateless CPI v1 recovery verification.
 *
 * Bob supplies trusted notice timestamp + the fresh challenge he generated.
 * getTransaction is injectable for offline tests; production uses get_transaction_evidence.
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
    validateTransactionId(registrationTxId, "Invalid registration transaction ID");
    validateTransactionId(recoveryTxId, "Invalid recovery transaction ID");
    if (registrationTxId.toLowerCase() === recoveryTxId.toLowerCase()) {
        throw new CpiValidationError("Registration and recovery transactions must be different");
    }
    const expectedRecoveryHex = textHex(recoveryPayload(challenge));
    const noticeMillis = parseRecoveryNoticeTime(recoveryNoticeTime);

    if (!getTransaction) {
        ({ get_transaction_evidence: getTransaction } = await import("./get_transaction_evidence.mjs"));
    }

    // A lookup failure is not a caller validation error, even if a dependency
    // happens to throw the same error class.
    let registration, recovery;
    try {
        [registration, recovery] = await Promise.all([
            getTransaction(registrationTxId), getTransaction(recoveryTxId)
        ]);
    } catch (error) {
        if (error instanceof CpiValidationError) {
            throw new Error("Transaction lookup failed", { cause: error });
        }
        throw error;
    }
    const registrationChecks = checkRegisterDataEvidence(registration, textHex(REGISTER_PAYLOAD));
    const recoveryChecks = checkRegisterDataEvidence(recovery, expectedRecoveryHex);
    const validRegistrationTime = Date.parse(registration?.block_timestamp);
    const validRecoveryTime = Date.parse(recovery?.block_timestamp);

    const checks = {
        registration_finalized: registrationChecks.finalized,
        recovery_finalized: recoveryChecks.finalized,
        registration_success: registrationChecks.success,
        recovery_success: recoveryChecks.success,
        registration_type: registrationChecks.type,
        recovery_type: recoveryChecks.type,
        registration_payload: registrationChecks.payload,
        recovery_payload: recoveryChecks.payload,
        same_sender: matchesSender(recovery, registration?.sender),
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
