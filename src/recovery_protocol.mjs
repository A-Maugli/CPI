/**
 * src/recovery_protocol.mjs
 *
 * Purpose: Shared CPI v1 protocol constants, challenge generation and payload encoding.
 * Called by: Imported by both wallet controllers, api.mjs, verify_recovery.mjs and tests.
 * Dependencies / behavior: Uses Web Crypto and TextEncoder available in Node.js 24 and
 *     modern browsers. Defines raw UTF-8 Register Data payloads, not CBOR; does not manage
 *     challenge consumption.
 */

/** CPI v1: raw UTF-8 register-data payloads (no CBOR). */
export const REGISTER_PAYLOAD = "CPI:V1:REGISTER";
export const RECOVERY_PREFIX = "CPI:V1:RECOVER:";

/** Bob creates a 32-byte random challenge, written as 64 lowercase hex characters. */
export function createChallenge() {
    // crypto is provided by Node.js and current browsers.
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

export function validateChallenge(challenge) {
    if (typeof challenge !== "string" || !/^[0-9a-f]{64}$/.test(challenge)) {
        throw new Error("Challenge must be 32 random bytes represented by 64 lowercase hex characters");
    }
    return challenge;
}

export function recoveryPayload(challenge) {
    return RECOVERY_PREFIX + validateChallenge(challenge);
}

export function textHex(text) {
    return Array.from(new TextEncoder().encode(text), b => b.toString(16).padStart(2, "0")).join("");
}
