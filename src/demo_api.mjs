/**
 * src/demo_api.mjs
 *
 * Purpose: Local HTTP API for the CPI browser demonstration.
 * Called by: Started with npm run api; wallet_registration.mjs and wallet_recovery.mjs call it through
 *     Vite’s /api proxy.
 * Dependencies / behavior: Uses Node HTTP, testnet_client.mjs, get_transaction_evidence.mjs and
 *     verify_recovery.mjs. Binds to 127.0.0.1:3001; waits for finalization and returns TX1
 *     or TX2 submission checks, or full recovery evidence. Not the public MCP endpoint.
 */

import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { REGISTER_PAYLOAD, recoveryPayload, textHex } from "./recovery_protocol.mjs";
import { CpiValidationError, isTransactionId } from "./validation.mjs";
import { checkRegisterDataEvidence, matchesSender } from "./transaction_evidence.mjs";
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
    const evidence = checkRegisterDataEvidence(tx, expectedPayloadHex);
    const checks = {
        sender: matchesSender(tx, expectedSender),
        type: evidence.type,
        payload: evidence.payload
    };
    return {
        ...tx,
        checks,
        verified: evidence.finalized && evidence.success &&
            Object.values(checks).every(Boolean)
    };
}

const MAX_BODY_BYTES = 4096;

async function readJsonBody(req) {
    const parts = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) throw new CpiValidationError("Request body too large");
        parts.push(chunk);
    }
    let data;
    try {
        data = JSON.parse(Buffer.concat(parts).toString("utf8"));
    } catch {
        throw new CpiValidationError("Invalid JSON body");
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new CpiValidationError("Expected a JSON object");
    }
    return data;
}

// Inject only the blockchain operations for offline HTTP regression tests.
export function createApiServer({ getTransaction, waitForFinalization }) {
    return createServer(createDemoHandler({ getTransaction, waitForFinalization }));
}

export function createDemoHandler({ getTransaction, waitForFinalization, allowRecovery = true }) {
    return async (req, res) => {
        const url = new URL(req.url, "http://localhost");
        const match = url.pathname.match(
            /^\/api\/transaction\/([^/]+)(\/wait)?$/
        );

        if (allowRecovery && url.pathname === "/api/recovery/verify" && req.method === "POST") {
            let body;
            try {
                body = await readJsonBody(req);
                // Fail on malformed data before attempting blockchain calls.
                if (!["registration_tx_id", "recovery_tx_id", "challenge", "recovery_notification_time"]
                    .every(key => typeof body[key] === "string")) {
                    throw new CpiValidationError("Expected registration_tx_id, recovery_tx_id, challenge, recovery_notification_time as strings");
                }
            } catch (error) {
                return respond(res, 400, { error: error instanceof CpiValidationError
                    ? error.message : "Unable to read request body" });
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
                if (error instanceof CpiValidationError) {
                    return respond(res, 400, { error: error.message });
                }
                console.error("Recovery verification error: internal verification failure");
                return respond(res, 502, { error: "Concordium transaction lookup failed" });
            }
        }

        if (req.method !== "GET" || !match || !isTransactionId(match[1])) {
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
                    if (error instanceof CpiValidationError) {
                        return respond(res, 400, { error: error.message });
                    }
                    console.error("Recovery payload preparation failed");
                    return respond(res, 500, { error: "Unable to prepare recovery payload" });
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
            console.error("API error: internal transaction lookup failure");
            return respond(res, 502, {
                error: "Concordium transaction lookup failed"
            });
        }
    };
}

async function startLocalApi() {
    const { TransactionHash } = await import("@concordium/web-sdk");
    const { client } = await import("./testnet_client.mjs");
    const { get_transaction_evidence } = await import("./get_transaction_evidence.mjs");

    const server = createApiServer({
        getTransaction: get_transaction_evidence,
        waitForFinalization: txId => client.waitForTransactionFinalization(
            TransactionHash.fromHexString(txId), WAIT_TIMEOUT_MS
        )
    });

    server.listen(PORT, "127.0.0.1", () => {
        console.log(`CPI API: http://127.0.0.1:${PORT}`);
    });
}

// Start the local HTTP server only when executed directly.
// Keep asynchronous initialization out of the module's top level.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    startLocalApi().catch(error => {
        console.error("Failed to start CPI API:", error);
        process.exitCode = 1;
    });
}
