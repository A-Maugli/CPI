/**
 * test/test_verify_recovery.mjs
 *
 * Purpose: Offline regression tests for CPI v1 protocol and core evidence verification.
 * Called by: Executed by npm test or node --test test/test_verify_recovery.mjs.
 * Dependencies / behavior: Uses Node test/assert, recovery_protocol.mjs and
 *     verify_recovery.mjs with injected transaction evidence; no live blockchain requests.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { verify_recovery } from "../src/verify_recovery.mjs";
import { createChallenge, recoveryPayload, textHex, REGISTER_PAYLOAD } from "../src/recovery_protocol.mjs";

const tx1 = "1".repeat(64);
const tx2 = "2".repeat(64);
const challenge = "ab".repeat(32);
const sender = "4HHsFVpw74SUfzrZSZB4gJEbA6TK53c5oYmUVD4s6ZURFj1Ea3";
const notice = "2026-12-01T22:00:00Z";
const registration = {status:"finalized",success:true,sender,transaction_type:"registerData",
    block_timestamp:"2026-11-30T12:00:00Z",registered_data_hex:"4350493a56313a5245474953544552"};
const recovery = {status:"finalized",success:true,sender,transaction_type:"registerData",
    block_timestamp:"2026-12-01T22:10:00Z",registered_data_hex:"4350493a56313a5245434f5645523a" + "6162".repeat(32)};

function lookup(reg=registration, rec=recovery) {
    return async id => id === tx1 ? reg : id === tx2 ? rec : undefined;
}

test("CPI v1 registration payload preserves the specified bytes", () => {
    assert.equal(REGISTER_PAYLOAD, "CPI:V1:REGISTER");
    assert.equal(textHex(REGISTER_PAYLOAD), registration.registered_data_hex);
});

test("CPI v1 recovery payload preserves the specified bytes", () => {
    assert.equal(recoveryPayload(challenge), "CPI:V1:RECOVER:" + challenge);
    assert.equal(textHex(recoveryPayload(challenge)), recovery.registered_data_hex);
});

test("Bob's generated challenge is 32 random bytes in lowercase hex", () => {
    const value = createChallenge();
    assert.match(value, /^[0-9a-f]{64}$/);
    assert.notEqual(value, createChallenge());
});

test("valid independent on-chain evidence passes", async () => {
    const result = await verify_recovery(tx1, tx2, challenge, notice, lookup());
    assert.equal(result.verified, true);
    assert.deepEqual(result.failed_checks, []);
    assert.equal(Object.keys(result.checks).length, 12);
    assert.ok(Object.values(result.checks).every(value => value === true));
});

test("incorrect challenge fails", async () => {
    const result = await verify_recovery(tx1, tx2, "cd".repeat(32), notice, lookup());
    assert.equal(result.verified, false);
    assert.deepEqual(result.failed_checks, ["recovery_payload"]);
});

test("different sender fails", async () => {
    const result = await verify_recovery(tx1, tx2, challenge, notice, lookup(registration, {...recovery,sender:"another"}));
    assert.equal(result.checks.same_sender, false);
});

test("recovery before notice fails", async () => {
    const result = await verify_recovery(tx1, tx2, challenge, "2026-12-01T22:20:00Z", lookup());
    assert.equal(result.checks.recovery_after_notification, false);
});

test("failed or unfinalized transaction fails", async () => {
    const result = await verify_recovery(tx1, tx2, challenge, notice, lookup(registration, {...recovery,status:"received",success:false}));
    assert.equal(result.verified, false);
    assert.equal(result.checks.recovery_finalized, false);
});

test("CBOR-encoded register payload fails closed", async () => {
    const result = await verify_recovery(tx1, tx2, challenge, notice, lookup({...registration,registered_data_hex:"6f"+registration.registered_data_hex},recovery));
    assert.equal(result.checks.registration_payload, false);
});

test("invalid challenge and missing timezone rejected", async () => {
    await assert.rejects(verify_recovery(tx1,tx2,"hello",notice,lookup()),/Challenge/);
    await assert.rejects(verify_recovery(tx1,tx2,challenge,"2026-12-01T22:00:00",lookup()),/timezone/);
});


test("registration must predate Proton recovery notification", async () => {
    const result = await verify_recovery(tx1, tx2, challenge, "2026-11-29T22:00:00Z", lookup());
    assert.equal(result.checks.registration_before_notification, false);
});

test("all public check names and their order remain unchanged", async () => {
    const result = await verify_recovery(tx1, tx2, challenge, notice, lookup());
    assert.deepEqual(Object.keys(result.checks), [
        "registration_finalized", "recovery_finalized", "registration_success", "recovery_success",
        "registration_type", "recovery_type", "registration_payload", "recovery_payload",
        "same_sender", "registration_before_notification", "registration_before_recovery", "recovery_after_notification"
    ]);
});

test("malformed payload evidence fails closed without throwing", async () => {
    for (const payload of [null, undefined, 123, {}, []]) {
        const result = await verify_recovery(tx1, tx2, challenge, notice,
            lookup(registration, {...recovery, registered_data_hex: payload}));
        assert.equal(result.verified, false);
        assert.deepEqual(result.failed_checks, ["recovery_payload"]);
    }
});

test("v1 validation retains case and timezone rules and rejects identical hashes before lookup", async () => {
    const { CpiValidationError, isTransactionId, validateChallenge, parseRecoveryNoticeTime } =
        await import("../src/validation.mjs");
    assert.equal(isTransactionId("AB".repeat(32)), true);
    assert.equal(isTransactionId({toString: () => tx1}), false);
    assert.equal(isTransactionId(tx1 + "\n"), false);
    assert.throws(() => validateChallenge("AB".repeat(32)), CpiValidationError);
    assert.equal(parseRecoveryNoticeTime("2026-12-01T23:00:00+01:00"), Date.parse(notice));
    assert.throws(() => parseRecoveryNoticeTime("2026-12-01T22:00:00"), CpiValidationError);
    let calls = 0;
    await assert.rejects(verify_recovery("ab".repeat(32), "AB".repeat(32), challenge, notice,
        async () => { calls++; }), CpiValidationError);
    assert.equal(calls, 0);
});
