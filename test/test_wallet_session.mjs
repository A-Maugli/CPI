import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createWalletSession, TESTNET_GENESIS_HASH } from "../src/wallet_session.mjs";

function setup() {
    const provider = new EventEmitter();
    provider.chain = TESTNET_GENESIS_HASH;
    provider.selected = "Alice";
    provider.accounts = ["Alice"];
    provider.requestAccounts = async () => provider.accounts;
    provider.getSelectedChain = async () => provider.chain;
    provider.getMostRecentlySelectedAccount = async () => provider.selected;
    const session = createWalletSession(async () => provider);
    return { provider, session };
}

const unexpectedSend = () => assert.fail("Signing must not be requested");

test("one session supplies the same explicit account for both submissions", async () => {
    const { provider, session } = setup();
    await session.connect();
    for (const hash of ["TX1", "TX2"]) {
        const result = await session.submit((p, sender) => {
            assert.equal(p, provider);
            assert.equal(sender, "Alice");
            return hash;
        });
        assert.deepEqual(result, { txHash: hash, sender: "Alice" });
    }
});

test("local disconnect prevents signing and reconnect does not duplicate listeners", async () => {
    const { provider, session } = setup();
    await session.connect();
    session.disconnect();
    provider.emit("accountChanged", "Alice");
    assert.deepEqual(session.state(), { account: null, busy: false });
    await assert.rejects(session.submit(unexpectedSend), /Connect/);
    provider.selected = "Other";
    provider.accounts = ["Other"];
    await session.connect();
    assert.equal(session.state().account, "Other");
    for (const event of ["accountChanged", "accountDisconnected", "chainChanged"]) {
        assert.equal(provider.listenerCount(event), 1);
    }
});

test("wrong or unavailable network blocks connection", async () => {
    for (const chain of ["mainnet", undefined]) {
        const { provider, session } = setup();
        provider.chain = chain;
        await assert.rejects(session.connect(), /Testnet/);
        assert.equal(session.state().account, null);
        await assert.rejects(session.submit(unexpectedSend), /Connect/);
    }
});

test("empty account selection or unexpected fallback account blocks connection", async () => {
    for (const accounts of [[], ["Other"]]) {
        const { provider, session } = setup();
        provider.accounts = accounts;
        await assert.rejects(session.connect(), /authorized account/);
        assert.equal(session.state().account, null);
    }
});

test("wallet rejection clears state and allows a new connection attempt", async () => {
    const { provider, session } = setup();
    provider.requestAccounts = async () => { throw new Error("Rejected"); };
    await assert.rejects(session.connect(), /Rejected/);
    assert.deepEqual(session.state(), { account: null, busy: false });
    provider.requestAccounts = async () => ["Alice"];
    await session.connect();
    assert.equal(session.state().account, "Alice");
});

test("account, disconnect and chain events invalidate the session", async () => {
    for (const event of ["accountChanged", "accountDisconnected", "chainChanged"]) {
        const { provider, session } = setup();
        await session.connect();
        provider.emit(event);
        assert.equal(session.state().account, null);
        await assert.rejects(session.submit(unexpectedSend), /Connect/);
    }
});

test("silent account or network changes are caught before signing", async () => {
    for (const change of [p => { p.selected = "Other"; }, p => { p.chain = "mainnet"; }, p => { p.selected = undefined; }]) {
        const { provider, session } = setup();
        await session.connect();
        change(provider);
        await assert.rejects(session.submit(unexpectedSend));
        assert.equal(session.state().account, null);
    }
});

test("wallet events during asynchronous preflight block signing", async () => {
    const { provider, session } = setup();
    await session.connect();
    provider.getMostRecentlySelectedAccount = async () => {
        provider.emit("accountChanged", "Other");
        return "Alice";
    };
    await assert.rejects(session.submit(unexpectedSend), /changed/);
    assert.equal(session.state().account, null);
});

test("wallet events during connection preflight block connection", async () => {
    const { provider, session } = setup();
    provider.getMostRecentlySelectedAccount = async () => {
        provider.emit("chainChanged");
        return "Alice";
    };
    await assert.rejects(session.connect(), /changed/);
    assert.deepEqual(session.state(), { account: null, busy: false });
});

test("overlapping signing, connect and disconnect requests are blocked", async () => {
    const { session } = setup();
    await session.connect();
    let release;
    const pending = session.submit(() => new Promise(resolve => { release = resolve; }));
    await assert.rejects(session.submit(unexpectedSend), /in progress/);
    await assert.rejects(session.connect(), /in progress/);
    assert.throws(() => session.disconnect(), /finish/);
    // The preflight may still be awaiting the wallet.
    await new Promise(resolve => setImmediate(resolve));
    release("TX1");
    assert.deepEqual(await pending, { txHash: "TX1", sender: "Alice" });
    assert.equal(session.state().busy, false);
});

test("event during wallet approval retains original sender and returned hash", async () => {
    const { provider, session } = setup();
    await session.connect();
    const result = await session.submit(() => {
        provider.emit("accountChanged", "Other");
        return "TX1";
    });
    assert.deepEqual(result, { txHash: "TX1", sender: "Alice" });
    assert.deepEqual(session.state(), { account: null, busy: false });
});

test("rejected signing request releases the busy guard", async () => {
    const { session } = setup();
    await session.connect();
    await assert.rejects(session.submit(() => { throw new Error("Rejected"); }), /Rejected/);
    assert.equal(session.state().busy, false);
    assert.equal((await session.submit(() => "TX2")).txHash, "TX2");
});
