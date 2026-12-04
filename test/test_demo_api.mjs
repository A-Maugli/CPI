/** Offline HTTP regression tests for the local demo API; no SDK or blockchain calls. */
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApiServer } from "../src/demo_api.mjs";

const tx1 = "1".repeat(64);
const tx2 = "2".repeat(64);
const challenge = "ab".repeat(32);
const sender = "4HHsFVpw74SUfzrZSZB4gJEbA6TK53c5oYmUVD4s6ZURFj1Ea3";
const notice = "2026-12-01T22:00:00Z";
const registration = { transaction_id: tx1, status: "finalized", success: true, sender,
    transaction_type: "registerData", registered_data_hex: "4350493a56313a5245474953544552",
    block_timestamp: "2026-11-30T12:00:00Z" };
const recovery = { ...registration, transaction_id: tx2,
    registered_data_hex: "4350493a56313a5245434f5645523a" + "6162".repeat(32),
    block_timestamp: "2026-12-01T22:10:00Z" };

async function setup(t, overrides = {}) {
    const calls = [];
    const server = createApiServer({
        getTransaction: async id => { calls.push(["lookup", id]); return id === tx1 ? registration : recovery; },
        waitForFinalization: async id => { calls.push(["wait", id]); },
        ...overrides
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
    const base = `http://127.0.0.1:${server.address().port}`;
    return { calls, request: async (path, options) => {
        const response = await fetch(base + path, options);
        return { status: response.status, body: await response.json() };
    } };
}
const waitPath = (id, params = {}) => `/api/transaction/${id}/wait?${new URLSearchParams({ sender, ...params })}`;

test("TX1 default wait remains backward compatible", async t => {
    const { request } = await setup(t);
    const { status, body } = await request(waitPath(tx1));
    assert.equal(status, 200);
    assert.equal(body.verified, true);
    assert.deepEqual(body.checks, { sender: true, type: true, payload: true });
});

test("TX2 wait accepts the exact recovery payload, not the registration payload", async t => {
    const { request } = await setup(t);
    const { status, body } = await request(waitPath(tx2, { kind: "recovery", challenge }));
    assert.equal(status, 200);
    assert.equal(body.verified, true);
    assert.deepEqual(body.checks, { sender: true, type: true, payload: true });
    assert.equal((await request(waitPath(tx2))).body.verified, false);
    assert.equal((await request(waitPath(tx1, { kind: "recovery", challenge }))).body.verified, false);
});

test("TX2 with the wrong expected challenge fails the payload check", async t => {
    const { request } = await setup(t);
    const { status, body } = await request(waitPath(tx2, { kind: "recovery", challenge: "cd".repeat(32) }));
    assert.equal(status, 200);
    assert.equal(body.verified, false);
    assert.equal(body.checks.payload, false);
});

test("TX2 with a different expected sender fails the sender check", async t => {
    const { request } = await setup(t);
    const { body } = await request(waitPath(tx2, { kind: "recovery", challenge, sender: "A".repeat(50) }));
    assert.equal(body.verified, false);
    assert.equal(body.checks.sender, false);
});

test("TX2 with the wrong transaction type cannot pass", async t => {
    const { request } = await setup(t, { getTransaction: async () => ({ ...recovery, transaction_type: "transfer" }) });
    const { body } = await request(waitPath(tx2, { kind: "recovery", challenge }));
    assert.equal(body.verified, false);
    assert.equal(body.checks.type, false);
});

test("invalid wait parameters are rejected before any blockchain operations", async t => {
    const { request, calls } = await setup(t);
    for (const params of [{ kind: "recovery" }, { kind: "recovery", challenge: "ab" },
        { kind: "unknown" }, { challenge }, { sender: "invalid" }]) {
        assert.equal((await request(waitPath(tx2, params))).status, 400);
    }
    assert.deepEqual(calls, []);
});

test("unfinalized TX2 remains pending, not verified", async t => {
    const { request } = await setup(t, { getTransaction: async () => ({ status: "received" }) });
    const { status, body } = await request(waitPath(tx2, { kind: "recovery", challenge }));
    assert.equal(status, 202);
    assert.equal(body.verified, false);
});

test("failed TX2 execution does not pass submission verification", async t => {
    const { request } = await setup(t, { getTransaction: async () => ({ ...recovery, success: false }) });
    const { status, body } = await request(waitPath(tx2, { kind: "recovery", challenge }));
    assert.equal(status, 200);
    assert.equal(body.verified, false);
});

test("plain evidence lookup remains unchanged", async t => {
    const { request, calls } = await setup(t);
    assert.deepEqual(await request(`/api/transaction/${tx2}`), { status: 200, body: recovery });
    assert.deepEqual(calls, [["lookup", tx2]]);
});

test("full recovery HTTP route retains all twelve checks", async t => {
    const { request } = await setup(t);
    const { status, body } = await request("/api/recovery/verify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registration_tx_id: tx1, recovery_tx_id: tx2, challenge, recovery_notification_time: notice })
    });
    assert.equal(status, 200);
    assert.equal(body.verified, true);
    assert.equal(Object.keys(body.checks).length, 12);
    assert.deepEqual(body.failed_checks, []);
});

const recoveryRequest = overrides => ({
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ registration_tx_id: tx1, recovery_tx_id: tx2, challenge,
        recovery_notification_time: notice, ...overrides })
});

test("invalid recovery inputs return 400 before lookup", async t => {
    const { request, calls } = await setup(t);
    for (const invalid of [{registration_tx_id: "bad"}, {recovery_tx_id: tx1},
        {challenge: "AB".repeat(32)}, {recovery_notification_time: "2026-12-01T22:00:00"},
        {challenge: null}]) {
        assert.equal((await request("/api/recovery/verify", recoveryRequest(invalid))).status, 400);
    }
    assert.deepEqual(calls, []);
});

test("internal lookup errors are sanitized 502 responses, not input errors", async t => {
    const { CpiValidationError } = await import("../src/validation.mjs");
    let failure;
    const { request } = await setup(t, {getTransaction: async () => {throw failure;}});
    for (failure of [new Error("Invalid internal configuration: secret"),
        new Error("Invalid registration transaction ID"), new CpiValidationError("secret")]) {
        assert.deepEqual(await request("/api/recovery/verify", recoveryRequest()),
            {status: 502, body: {error: "Concordium transaction lookup failed"}});
    }
    assert.deepEqual(await request(`/api/transaction/${tx1}`),
        {status: 502, body: {error: "Concordium transaction lookup failed"}});
});

test("invalid transaction path remains a 404 without blockchain operations", async t => {
    const { request, calls } = await setup(t);
    assert.equal((await request("/api/transaction/invalid/wait")).status, 404);
    assert.equal((await request(`/api/transaction/${tx1}0`)).status, 404);
    assert.deepEqual(calls, []);
});

test("malformed TX2 payload evidence fails the same check as the full verifier", async t => {
    const { request } = await setup(t, {getTransaction: async id => id === tx1 ? registration :
        {...recovery, registered_data_hex: 123}});
    const submission = await request(waitPath(tx2, {kind: "recovery", challenge}));
    assert.equal(submission.status, 200);
    assert.equal(submission.body.verified, false);
    assert.equal(submission.body.checks.payload, false);
    const full = await request("/api/recovery/verify", recoveryRequest());
    assert.equal(full.status, 200);
    assert.equal(full.body.verified, false);
    assert.deepEqual(full.body.failed_checks, ["recovery_payload"]);
});
