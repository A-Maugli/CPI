/**
 * src/api.mjs
 *
 * Purpose: Local HTTP API for the CPI browser demonstration.
 * Called by: Started with npm run api; wallet.mjs and wallet_recovery.mjs call it through
 *     Vite’s /api proxy.
 * Dependencies / behavior: Uses Node HTTP, concordium.mjs, get_signer.mjs and
 *     verify_recovery.mjs. Binds to 127.0.0.1:3001; waits for finalization and returns TX1
 *     or TX2 submission checks, or full recovery evidence. Not the public MCP endpoint.
 */

import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { REGISTER_PAYLOAD, recoveryPayload, textHex } from "./recovery_protocol.mjs";
import { verify_recovery } from "./verify_recovery.mjs";

const PORT = 3001;
const WAIT_TIMEOUT_MS = 60_000;
const REGISTER_HEX = textHex(REGISTER_PAYLOAD);

function respond(res, status, data) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    res.end(JSON.stringify(data));
}

function checkSubmittedTransaction(tx, expectedSender, expectedPayloadHex) {
    const checks = {
        sender: tx.sender === expectedSender,
        type: tx.transaction_type === "registerData",
        payload: tx.registered_data_hex?.toLowerCase() === expectedPayloadHex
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

// Inject only the blockchain operations for offline HTTP regression tests.
export function createApiServer({ getTransaction, waitForFinalization }) {
    return createServer(async (req, res) => {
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
                    body.recovery_notification_time,
                    getTransaction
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

        // Keep the existing TX1 default; TX2 requires an explicit expected challenge.
        let expectedPayloadHex = REGISTER_HEX;
        if (mustWait) {
            const kind = url.searchParams.get("kind") ?? "registration";
            if (kind === "recovery") {
                try {
                    expectedPayloadHex = textHex(recoveryPayload(url.searchParams.get("challenge")));
                } catch (error) {
                    return respond(res, 400, { error: error.message });
                }
            } else if (kind !== "registration" || url.searchParams.has("challenge")) {
                return respond(res, 400, { error: "Expected registration or recovery transaction kind with a challenge only for recovery" });
            }
        }

        try {
            if (mustWait) {
                try {
                    await waitForFinalization(txId);
                } catch (waitError) {
                    // A timeout does not imply a failed transaction. Query its current
                    // status before telling the browser what happened.
                    console.warn("Finalization wait ended:", waitError);
                    const current = await getTransaction(txId);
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

            const tx = await getTransaction(txId);
            if (!mustWait) return respond(res, 200, tx);
            if (tx.status !== "finalized") {
                return respond(res, 202, { ...tx, verified: false });
            }
            return respond(res, 200, checkSubmittedTransaction(tx, expectedSender, expectedPayloadHex));

        } catch (error) {
            console.error("API error:", error);
            return respond(res, 502, {
                error: "Concordium transaction lookup failed",
                detail: error.message
            });
        }
    });
}

// Importing the HTTP handler for tests neither opens a port nor loads the SDK.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const { TransactionHash } = await import("@concordium/web-sdk");
    const { client } = await import("./concordium.mjs");
    const { get_signer } = await import("./get_signer.mjs");
    const server = createApiServer({
        getTransaction: get_signer,
        waitForFinalization: txId => client.waitForTransactionFinalization(
            TransactionHash.fromHexString(txId), WAIT_TIMEOUT_MS
        )
    });
    server.listen(PORT, "127.0.0.1", () => {
        console.log(`CPI API: http://127.0.0.1:${PORT}`);
    });
}
