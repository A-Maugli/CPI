/** Shared, browser-safe CPI input rules. No SDK or network dependencies. */
export const TRANSACTION_ID_PATTERN = /^[0-9a-fA-F]{64}$/;
export const CHALLENGE_PATTERN = /^[0-9a-f]{64}$/;
const NOTICE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

/** A public, intentional input-validation error, not a failed evidence check. */
export class CpiValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = "CpiValidationError";
    }
}

export function isTransactionId(value) {
    return typeof value === "string" && TRANSACTION_ID_PATTERN.test(value);
}

export function validateTransactionId(value, message = "Invalid transaction ID") {
    if (!isTransactionId(value)) throw new CpiValidationError(message);
    return value;
}

export function validateChallenge(challenge) {
    if (typeof challenge !== "string" || !CHALLENGE_PATTERN.test(challenge)) {
        throw new CpiValidationError("Challenge must be 32 random bytes represented by 64 lowercase hex characters");
    }
    return challenge;
}

/** Preserve the v1 timestamp format and Date.parse semantics. */
export function parseRecoveryNoticeTime(value) {
    const millis = typeof value === "string" && NOTICE_TIME_PATTERN.test(value)
        ? Date.parse(value) : NaN;
    if (!Number.isFinite(millis)) {
        throw new CpiValidationError("Recovery notice time must be an ISO 8601 timestamp with timezone");
    }
    return millis;
}
