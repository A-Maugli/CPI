/**
 * test/test_mcp_recovery.mjs
 *
 * Purpose: Offline regression tests for MCP adapter results, input validation and error
 *     sanitization.
 * Called by: Executed by npm test or node --test test/test_mcp_recovery.mjs.
 * Dependencies / behavior: Uses Node test/assert, mcp_recovery.mjs and injected
 *     transaction lookups; no live blockchain requests.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { callRecoveryVerifier } from "../src/mcp_recovery.mjs";
import { REGISTER_PAYLOAD, recoveryPayload, textHex } from "../src/recovery_protocol.mjs";

const registration_tx_id = "1".repeat(64);
const recovery_tx_id = "2".repeat(64);
const challenge = "ab".repeat(32);
const recovery_notification_time = "2026-12-02T15:50:04Z";
const sender = "4HHsFVpw74SUfzrZSZB4gJEbA6TK53c5oYmUVD4s6ZURFj1Ea3";
const registration = { status: "finalized", success: true, sender,
    transaction_type: "registerData", registered_data_hex: textHex(REGISTER_PAYLOAD),
    block_timestamp: "2026-12-01T20:53:03Z" };
const recovery = { status: "finalized", success: true, sender,
    transaction_type: "registerData", registered_data_hex: textHex(recoveryPayload(challenge)),
    block_timestamp: "2026-12-02T15:52:04Z" };
const args = { registration_tx_id, recovery_tx_id, challenge, recovery_notification_time };
const lookup = async id => id === registration_tx_id ? registration : id === recovery_tx_id ? recovery : undefined;

test("MCP adapter returns verified structured evidence", async () => {
    const result = await callRecoveryVerifier(args, lookup);
    assert.equal(result.isError, undefined);
    assert.equal(result.structuredContent.verified, true);
    assert.equal(result.structuredContent.failed_checks.length, 0);
    assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
});

test("MCP adapter reports failed evidence checks as a normal result", async () => {
    const result = await callRecoveryVerifier({ ...args, challenge: "cd".repeat(32) }, lookup);
    assert.equal(result.isError, undefined);
    assert.equal(result.structuredContent.verified, false);
    assert.deepEqual(result.structuredContent.failed_checks, ["recovery_payload"]);
});

test("MCP adapter rejects invalid requests without fetching transactions", async () => {
    const result = await callRecoveryVerifier({ ...args, challenge: "not-hex" }, async () => { throw new Error("must not call"); });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Challenge must/);
});

test("MCP adapter reports inaccessible blockchain without leaking internal errors", async () => {
    const result = await callRecoveryVerifier(args, async () => { throw new Error("example sensitive server detail"); });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /lookup unavailable/);
    assert.doesNotMatch(result.content[0].text, /sensitive/);
});

test("Internal errors beginning with Invalid are not exposed", async () => {

    const result = await callRecoveryVerifier(
        args,
        async () => {
            throw new Error("Invalid internal configuration: sensitive detail");
        }
    );

    assert.equal(result.isError, true);

    assert.match(
        result.content[0].text,
        /lookup unavailable/
    );

    assert.doesNotMatch(
        result.content[0].text,
        /sensitive/
    );
});

test("internal error with exactly a public validation message remains internal", async () => {
    const result = await callRecoveryVerifier(args, async () => {
        throw new Error("Invalid registration transaction ID");
    });
    assert.equal(result.isError, true);
    assert.equal(result.content[0].text, "Concordium Testnet lookup unavailable; verification not completed");
});

test("even a typed validation error from a lookup is not exposed as caller input error", async () => {
    const { CpiValidationError } = await import("../src/validation.mjs");
    const result = await callRecoveryVerifier(args, async () => {
        throw new CpiValidationError("sensitive lookup detail");
    });
    assert.equal(result.isError, true);
    assert.equal(result.content[0].text, "Concordium Testnet lookup unavailable; verification not completed");
});
