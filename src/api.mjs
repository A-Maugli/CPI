/**
 * src/api.mjs
 *
 * Purpose: Local HTTP API for the CPI browser demonstration.
 * Called by: Started with npm run api; wallet.mjs and wallet_recovery.mjs call it through
 *     Vite’s /api proxy.
 * Dependencies / behavior: Uses Node HTTP, concordium.mjs, get_signer.mjs and
 *     verify_recovery.mjs. Binds to 127.0.0.1:3001; waits for finalization and returns TX1
 *     checks or full recovery evidence. Not the public MCP endpoint.
 */

import { createServer } from "node:http";
import { TransactionHash } from "@concordium/web-sdk";
import { client } from "./concordium.mjs";
import { get_signer } from "./get_signer.mjs";
import { verify_recovery } from "./verify_recovery.mjs";

const PORT = 3001;
const WAIT_TIMEOUT_MS = 60_000;
const REGISTER_HEX = Buffer.from("CPI:V1:REGISTER", "utf8").toString("hex");

function respond(res, status, data) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    res.end(JSON.stringify(data));
}

function verifyRegistration(tx, expectedSender) {
    const checks = {
        sender: tx.sender === expectedSender,
        type: tx.transaction_type === "registerData",
        payload: tx.registered_data_hex?.toLowerCase() === REGISTER_HEX
    };
    return {
        ...tx,
        checks,
        verified: tx.status === "finalized" && tx.success === true &&
            Object.values(checks).every(Boolean)
    };
}

const MAX_BODY_BYTES = 4096;

async function readJsonBody(req) {
    const parts = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) throw new Error("Request body too large");
        parts.push(chunk);
    }
    let data;
    try {
        data = JSON.parse(Buffer.concat(parts).toString("utf8"));
    } catch {
        throw new Error("Invalid JSON body");
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("Expected a JSON object");
    }
    return data;
}

const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const match = url.pathname.match(
        /^\/api\/transaction\/([0-9a-fA-F]{64})(\/wait)?$/
    );

    if (url.pathname === "/api/recovery/verify" && req.method === "POST") {
        let body;
        try {
            body = await readJsonBody(req);
            // Fail on malformed data before attempting blockchain calls.
            if (!["registration_tx_id", "recovery_tx_id", "challenge", "recovery_notification_time"]
                .every(key => typeof body[key] === "string")) {
                throw new Error("Expected registration_tx_id, recovery_tx_id, challenge, recovery_notification_time as strings");
            }
        } catch (error) {
            return respond(res, 400, { error: error.message });
        }
        try {
            const result = await verify_recovery(
                body.registration_tx_id,
                body.recovery_tx_id,
                body.challenge,
                body.recovery_notification_time
            );
            return respond(res, 200, result);
        } catch (error) {
            // Distinguish invalid inputs from a failure of blockchain lookup.
            if (/^(Invalid|Registration and recovery|Challenge must|Recovery notice time)/.test(error.message)) {
                return respond(res, 400, { error: error.message });
            }
            console.error("Recovery verification error:", error);
            return respond(res, 502, { error: "Concordium transaction lookup failed", detail: error.message });
        }
    }

    if (req.method !== "GET" || !match) {
        return respond(res, 404, { error: "Unknown API endpoint" });
    }

    const txId = match[1];
    const mustWait = Boolean(match[2]);
    const expectedSender = url.searchParams.get("sender");

    if (mustWait && (!expectedSender || !/^[1-9A-HJ-NP-Za-km-z]{40,65}$/.test(expectedSender))) {
        return respond(res, 400, { error: "A valid expected sender account is required" });
    }

    try {
        if (mustWait) {
            try {
                await client.waitForTransactionFinalization(
                    TransactionHash.fromHexString(txId),
                    WAIT_TIMEOUT_MS
                );
            } catch (waitError) {
                // A timeout does not imply a failed transaction. Query its current
                // status before telling the browser what happened.
                console.warn("Finalization wait ended:", waitError);
                const current = await get_signer(txId);
                if (current.status !== "finalized") {
                    return respond(res, 202, {
                        transaction_id: txId,
                        status: current.status,
                        verified: false,
                        message: "Finalization not confirmed; check this TX-ID again later"
                    });
                }
            }
        }

        const tx = await get_signer(txId);
        if (!mustWait) return respond(res, 200, tx);
        if (tx.status !== "finalized") {
            return respond(res, 202, { ...tx, verified: false });
        }
        return respond(res, 200, verifyRegistration(tx, expectedSender));

    } catch (error) {
        console.error("API error:", error);
        return respond(res, 502, {
            error: "Concordium transaction lookup failed",
            detail: error.message
        });
    }
});

server.listen(PORT, "127.0.0.1", () => {
    console.log(`CPI API: http://127.0.0.1:${PORT}`);
});
