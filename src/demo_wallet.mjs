/** Shared browser wallet controls, transaction lookup and submission checks.
 * Loaded by both local demo controllers; no wallet is needed for read-only operations.
 */
import { detectConcordiumProvider } from "@concordium/browser-wallet-api-helpers";
import { AccountTransactionType, DataBlob } from "@concordium/web-sdk";
import { createWalletSession } from "./wallet_session.mjs";
import { isTransactionId } from "./validation.mjs";

export const $ = id => document.getElementById(id);
export function output(id, value) {
    $(id).textContent = typeof value === "string" ? value : JSON.stringify(value, null, 2);
}
export function errorMessage(error) {
    return error instanceof Error ? error.message : String(error ?? "Operation cancelled");
}
export async function requestJson(url, options = {}) {
    const response = await fetch(url, { cache: "no-store", ...options });
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
        throw new Error(`CPI API returned ${contentType || "unknown content type"} instead of JSON (HTTP ${response.status})`);
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? `HTTP ${response.status}`);
    return { status: response.status, data };
}

let submitting = false;
let lookingUp = false;
const wallet = createWalletSession(() => detectConcordiumProvider(10000), (state, message) => {
    if (message) output("wallet-status", message);
    updateButtons();
});

function updateButtons() {
    const { account, busy } = wallet.state();
    const locked = busy || submitting;
    output("account", account ?? "Not connected");
    $("connect").disabled = locked || Boolean(account);
    $("disconnect").disabled = locked || !account;
    $("register").disabled = locked || !account;
    $("submit-recovery").disabled = locked || !account;
    $("alice-challenge").disabled = submitting;
    $("check-existing").disabled = lookingUp;
    $("check-existing-registration").disabled = lookingUp || locked || !account;
}
updateButtons();

$("connect").addEventListener("click", async () => {
    output("wallet-error", "");
    try { await wallet.connect(); }
    catch (error) { output("wallet-error", errorMessage(error)); }
});
$("disconnect").addEventListener("click", () => {
    output("wallet-error", "");
    try { wallet.disconnect(); }
    catch (error) { output("wallet-error", errorMessage(error)); }
});

async function waitForEvidence(txHash, sender, kind, challenge) {
    const query = new URLSearchParams({ sender, kind });
    if (kind === "recovery") query.set("challenge", challenge);
    return requestJson(`/api/transaction/${encodeURIComponent(txHash)}/wait?${query}`);
}

// Utility lookup is independent of the wallet. The previous TX1 submission check
// remains available as a separate explicit operation against the displayed account.
async function lookupExisting(checkRegistration) {
    if (lookingUp) return;
    lookingUp = true;
    updateButtons();
    output("lookup-error", "");
    output("lookup-result", "");
    output("lookup-status", "Reading Testnet evidence...");
    try {
        const txHash = $("existing-tx").value.trim();
        if (!isTransactionId(txHash)) throw new Error("Transaction ID must be 64 hexadecimal characters.");
        if (checkRegistration) {
            const sender = wallet.state().account;
            if (!sender) throw new Error("Connect Alice's wallet first.");
            const { status, data } = await waitForEvidence(txHash, sender, "registration");
            output("lookup-result", data);
            output("lookup-status", `Expected sender: ${sender}. ${submissionStatus(status, data)}`);
        } else {
            const { data } = await requestJson(`/api/transaction/${encodeURIComponent(txHash)}`);
            output("lookup-result", data);
            output("lookup-status", "Evidence retrieved; no CPI recovery verification performed.");
        }
    } catch (error) {
        output("lookup-error", errorMessage(error));
        output("lookup-status", "Lookup not completed.");
    } finally {
        lookingUp = false;
        updateButtons();
    }
}
$("check-existing").addEventListener("click", () => lookupExisting(false));
$("check-existing-registration").addEventListener("click", () => lookupExisting(true));

function submissionStatus(status, tx) {
    if (status === 202 || tx.status !== "finalized") return "Finalization not confirmed; check the transaction ID later.";
    if (tx.success !== true) return "Finalized, but transaction execution failed.";
    if (tx.verified !== true) return "Finalized, but sender, type or payload did not match.";
    return `Finalized at ${tx.block_timestamp}; sender, type and payload match.`;
}

export async function submitData({ payload, kind, challenge, prefix }) {
    if (submitting) return;
    submitting = true;
    updateButtons();
    output(`${prefix}-error`, "");
    output(`${prefix}-submitted-id`, "");
    output(`${prefix}-result`, "");
    const explorer = $(`${prefix}-explorer`);
    explorer.hidden = true;
    explorer.removeAttribute("href");
    let txHash = null;
    try {
        output(`${prefix}-status`, "Checking Testnet and wallet account...");
        const submitted = await wallet.submit((provider, sender) => {
            output(`${prefix}-status`, `Awaiting wallet approval for ${sender}...`);
            return provider.sendTransaction(sender, AccountTransactionType.RegisterData,
                { data: new DataBlob(new TextEncoder().encode(payload)) });
        });
        txHash = submitted.txHash;
        output(`${prefix}-submitted-id`, txHash);
        if (isTransactionId(txHash)) {
            explorer.href = `https://ccdexplorer.io/testnet/transaction/${txHash}`;
            explorer.hidden = false;
        }
        output(`${prefix}-status`, "Submitted; checking finalization...");
        const { status, data } = await waitForEvidence(txHash, submitted.sender, kind, challenge);
        output(`${prefix}-result`, data);
        output(`${prefix}-status`, submissionStatus(status, data));
    } catch (error) {
        output(`${prefix}-error`, errorMessage(error));
        output(`${prefix}-status`, txHash
            ? "Submitted, but verification could not be completed. Retain the TX-ID."
            : "No TX-ID received. Check wallet activity before retrying.");
    } finally {
        submitting = false;
        updateButtons();
    }
}
