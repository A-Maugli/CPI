/**
 * src/wallet_registration.mjs
 *
 * Purpose: Browser UI controller for Alice’s enrollment (TX1) and existing TX1 inspection.
 * Called by: Loaded by the root index.html; handlers run on wallet connection,
 *     registration and verification button clicks.
 * Dependencies / behavior: Uses Browser Wallet API helpers and Web SDK RegisterData
 *     transactions, then calls the local API via Vite to check finalization, sender and
 *     enrollment payload. Wallet signing requires user approval.
 */

import {
    detectConcordiumProvider
} from "@concordium/browser-wallet-api-helpers";

import {
    AccountTransactionType,
    DataBlob
} from "@concordium/web-sdk";

import { REGISTER_PAYLOAD } from "./recovery_protocol.mjs";
import { isTransactionId } from "./validation.mjs";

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
    $("error").textContent = error instanceof Error
        ? error.message
        : String(error ?? "Wallet request was cancelled or failed");
}

function clearTransaction() {
    $("error").textContent = "";
    $("result").textContent = "";
    setStatus("submitted", "pending", "Submitted: Not started");
    setStatus("finalized", "pending", "Finalized: Not started");
    setStatus("verified", "pending", "Verified: Not started");
}

async function waitAndVerify(txHash, expectedAccount) {
    setStatus("finalized", "working", "Finalized: Waiting for Concordium...");
    setStatus("verified", "pending", "Verified: Waiting...");

    const url = `/api/transaction/${encodeURIComponent(txHash)}/wait` +
        `?sender=${encodeURIComponent(expectedAccount)}`;
    const response = await fetch(url, { cache: "no-store" });
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
        throw new Error(`CPI API returned ${contentType || "unknown content type"} instead of JSON (HTTP ${response.status})`);
    }
    const tx = await response.json();
    if (response.status === 202) {
        setStatus("finalized", "working", "Finalized: Not yet confirmed; retry verification later");
        setStatus("verified", "pending", "Verified: Pending finalization");
        $("result").textContent = JSON.stringify(tx, null, 2);
        return;
    }
    if (!response.ok) {
        throw new Error(`${tx.error ?? "API error"}: ${tx.detail ?? response.status}`);
    }
    if (tx.status !== "finalized") {
        throw new Error(`Unexpected transaction status: ${tx.status}`);
    }
    if (!tx.success) {
        setStatus("finalized", "success", `Finalized: Block ${tx.block_height} (execution failed)`);
        setStatus("verified", "failed", "Verified: Transaction execution failed");
        $("result").textContent = JSON.stringify(tx, null, 2);
        return;
    }

    setStatus("finalized", "success", `Finalized: Block ${tx.block_height}, ${tx.block_timestamp}`);
    $("result").textContent = JSON.stringify(tx, null, 2);
    if (!tx.verified) {
        setStatus("verified", "failed", "Verified: Sender, transaction type or payload mismatch");
        return;
    }
    setStatus("verified", "success", "Verified: Sender, transaction type and data match");
}

async function checkExistingTransaction(txHash) {
    if (!account) throw new Error("Connect your wallet first");
    if (!isTransactionId(txHash)) {
        throw new Error("Transaction ID must be 64 hexadecimal characters");
    }
    clearTransaction();
    setStatus("submitted", "success", `Submitted: ${txHash} (existing TX-ID)`);
    await waitAndVerify(txHash, account);
}

$("connect").addEventListener("click", async () => {
    $("error").textContent = "";
    try {
        provider = await detectConcordiumProvider(10000);
        account = await provider.connect();
        if (!account) throw new Error("Wallet returned no account");
        $("account").textContent = account;
        $("register").disabled = false;
        $("check-existing").disabled = false;
    } catch (error) {
        showError(error);
    }
});

$("register").addEventListener("click", async () => {
    $("register").disabled = true;
    clearTransaction();
    let txHash = null;
    try {
        if (!provider || !account) throw new Error("Wallet is not connected");
        setStatus("submitted", "working", "Submitted: Waiting for wallet approval...");
        txHash = await provider.sendTransaction(
            account,
            AccountTransactionType.RegisterData,
            { data: new DataBlob(new TextEncoder().encode(REGISTER_PAYLOAD)) }
        );
        setStatus("submitted", "success", `Submitted: ${txHash}`);
        $("result").textContent = `Transaction ID: ${txHash}\nhttps://ccdexplorer.io/testnet/transaction/${txHash}`;
        await waitAndVerify(txHash, account);
    } catch (error) {
        showError(error);
        if (!txHash) {
            setStatus("submitted", "failed", "Submitted: Wallet request failed or was cancelled");
        } else {
            if (!$("finalized").classList.contains("success")) {
                setStatus("finalized", "working", "Finalized: Could not confirm (transaction may still finalize)");
            }
            if (!$("verified").classList.contains("failed")) {
                setStatus("verified", "pending", "Verified: Not completed");
            }
        }
    } finally {
        $("register").disabled = false;
    }
});

$("check-existing").addEventListener("click", async () => {
    $("check-existing").disabled = true;
    try {
        const txHash = $("existing-tx").value.trim();
        await checkExistingTransaction(txHash);
    } catch (error) {
        showError(error);
    } finally {
        $("check-existing").disabled = false;
    }
});
