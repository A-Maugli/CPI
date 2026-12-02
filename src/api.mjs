import { createServer } from "node:http";
import { TransactionHash } from "@concordium/web-sdk";
import { client } from "./concordium.mjs";
import { get_signer } from "./get_signer.mjs";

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

const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const match = url.pathname.match(
        /^\/api\/transaction\/([0-9a-fA-F]{64})(\/wait)?$/
    );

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
