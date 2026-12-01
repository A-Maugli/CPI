
import {
    detectConcordiumProvider
} from "@concordium/browser-wallet-api-helpers";

import {
    AccountTransactionType,
    DataBlob
} from "@concordium/web-sdk";

const REGISTER_TEXT = "CPI:V1:REGISTER";
const EXPECTED_HEX = Array.from(
    new TextEncoder().encode(REGISTER_TEXT),
    b => b.toString(16).padStart(2, "0")
).join("");

const POLL_INTERVAL = 2000;
const MAX_ATTEMPTS = 30;

let provider = null;
let account = null;

const $ = id => document.getElementById(id);

function setStatus(id, state, message) {
    const element = $(id);
    element.className = `status ${state}`;
    element.textContent = message;
}

function showError(error) {
    console.error("CPI error:", error);

    const message = error instanceof Error
        ? `${error.message}\n${error.stack ?? ""}`
        : String(error);

    $("error").textContent = message;
}

function clearTransaction() {
    $("error").textContent = "";
    $("result").textContent = "";

    setStatus("submitted", "pending", "Submitted: Not started");
    setStatus("finalized", "pending", "Finalized: Not started");
    setStatus("verified", "pending", "Verified: Not started");
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchTransaction(txHash) {
    const response = await fetch(
        `/api/transaction/${encodeURIComponent(txHash)}`,
        { cache: "no-store" }
    );

    const body = await response.json();

    if (!response.ok) {
        throw new Error(
            `${body.error ?? "HTTP error"}: ${body.detail ?? response.status}`
        );
    }

    return body;
}

async function verifyTransaction(txHash, expectedAccount) {
    setStatus("finalized", "working", "Finalized: Waiting...");
    setStatus("verified", "pending", "Verified: Waiting...");

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const tx = await fetchTransaction(txHash);

        if (tx.status === "finalized") {
            if (!tx.success) {
                throw new Error(
                    "Transaction finalized, but execution failed"
                );
            }

            setStatus(
                "finalized",
                "success",
                `Finalized: Block ${tx.block_height}, ${tx.block_timestamp}`
            );

            const checks = {
                sender: tx.sender === expectedAccount,
                type: tx.transaction_type === "registerData",
                payload: tx.registered_data_hex?.toLowerCase()
                    === EXPECTED_HEX
            };

            $("result").textContent = JSON.stringify({
                transaction_id: txHash,
                sender: tx.sender,
                transaction_type: tx.transaction_type,
                block_timestamp: tx.block_timestamp,
                registered_data_text: tx.registered_data_text,
                checks
            }, null, 2);

            if (!Object.values(checks).every(Boolean)) {
                throw new Error(
                    "CPI verification failed:\n" +
                    JSON.stringify(checks, null, 2)
                );
            }

            setStatus(
                "verified",
                "success",
                "Verified: Sender, transaction type and data match"
            );
            return;
        }

        if (tx.status !== "received" &&
            tx.status !== "committed") {
            throw new Error(
                `Unexpected transaction status: ${tx.status}`
            );
        }

        setStatus(
            "finalized",
            "working",
            `Finalized: ${tx.status} (check ${attempt}/${MAX_ATTEMPTS})`
        );

        await sleep(POLL_INTERVAL);
    }

    throw new Error(
        "Finalization was not confirmed within the polling limit. " +
        "The transaction may still finalize. Check its ID later."
    );
}

$("connect").addEventListener("click", async () => {
    $("error").textContent = "";

    try {
        provider = await detectConcordiumProvider(10000);
        account = await provider.connect();

        if (!account) {
            throw new Error("Wallet returned no account");
        }

        $("account").textContent = account;
        $("register").disabled = false;

    } catch (error) {
        showError(error);
    }
});

$("register").addEventListener("click", async () => {
    $("register").disabled = true;
    clearTransaction();

    let txHash;

    try {
        if (!provider || !account) {
            throw new Error("Wallet is not connected");
        }

        const data = new TextEncoder().encode(REGISTER_TEXT);

        setStatus(
            "submitted",
            "working",
            "Submitted: Waiting for wallet approval..."
        );

        txHash = await provider.sendTransaction(
            account,
            AccountTransactionType.RegisterData,
            { data: new DataBlob(data) }
        );

        setStatus(
            "submitted",
            "success",
            `Submitted: ${txHash}`
        );

        $("result").textContent =
            `Transaction ID:\n${txHash}\n\n` +
            `Explorer:\nhttps://ccdexplorer.io/testnet/transaction/${txHash}`;

        await verifyTransaction(txHash, account);

    } catch (error) {
        showError(error);

        if (!txHash) {
            setStatus(
                "submitted",
                "failed",
                "Submitted: Wallet request failed or was cancelled"
            );
        } else {
            const status = $("finalized").classList.contains("success")
                ? "verified"
                : "finalized";

            setStatus(
                status,
                "failed",
                `${status === "verified" ? "Verified" : "Finalized"}: Error`
            );
        }

    } finally {
        $("register").disabled = false;
    }
});