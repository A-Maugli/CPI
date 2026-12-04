/**
 * src/wallet_recovery.mjs
 *
 * Purpose: Browser UI controller for Bob’s challenge, Alice’s TX2 and Bob’s evidence
 *     verification.
 * Called by: Loaded by the root index.html; invoked by the recovery section’s buttons.
 * Dependencies / behavior: Uses recovery_protocol.mjs, Browser Wallet API helpers and Web
 *     SDK. Alice signs TX2 in the wallet; Bob generates challenges locally and calls POST
 *     /api/recovery/verify without a wallet.
 */

import { detectConcordiumProvider } from "@concordium/browser-wallet-api-helpers";
import { AccountTransactionType, DataBlob } from "@concordium/web-sdk";
import { createChallenge, recoveryPayload } from "./recovery_protocol.mjs";

const $ = id => document.getElementById(id);
let walletProvider = null;
let walletAccount = null;

function output(id, value) {
    $(id).textContent = typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

function errorMessage(error) {
    return error instanceof Error ? error.message : String(error ?? "Operation cancelled");
}

// Bob's browser needs no wallet or secret keys.
$("create-challenge").addEventListener("click", () => {
    $("bob-challenge").value = createChallenge();
    output("recovery-error", "");
});

$("connect-recovery-wallet").addEventListener("click", async () => {
    output("recovery-error", "");
    try {
        walletProvider = await detectConcordiumProvider(10000);
        walletAccount = await walletProvider.connect();
        if (!walletAccount) throw new Error("Wallet returned no account");
        output("recovery-account", walletAccount);
        $("submit-recovery").disabled = false;
    } catch (error) {
        output("recovery-error", errorMessage(error));
    }
});

$("submit-recovery").addEventListener("click", async () => {
    const button = $("submit-recovery");
    button.disabled = true;
    output("recovery-error", "");
    output("recovery-tx-result", "");
    try {
        if (!walletProvider || !walletAccount) throw new Error("Connect Alice's wallet first");
        const challenge = $("alice-challenge").value.trim();
        const payload = recoveryPayload(challenge); // validates lowercase hex challenge
        output("recovery-tx-status", "Waiting for Alice to approve TX2 in Browser Wallet...");
        const txHash = await walletProvider.sendTransaction(
            walletAccount,
            AccountTransactionType.RegisterData,
            { data: new DataBlob(new TextEncoder().encode(payload)) }
        );
        output("recovery-tx-status", `Submitted TX2: ${txHash}. Checking finalization...`);
        output("recovery-tx-result", `TX2: ${txHash}\nhttps://ccdexplorer.io/testnet/transaction/${txHash}`);
        $("recovery-tx-id").value = txHash;
        // Check TX2 against the challenge Alice submitted, not the TX1 payload.
        const query = new URLSearchParams({ sender: walletAccount, kind: "recovery", challenge });
        const response = await fetch(`/api/transaction/${encodeURIComponent(txHash)}/wait?${query}`, { cache: "no-store" });
        const tx = await response.json();
        if (!response.ok && response.status !== 202) throw new Error(tx.error ?? `HTTP ${response.status}`);
        if (tx.status === "finalized" && tx.success === true && tx.verified === true) {
            output("recovery-tx-status", `TX2 finalized at ${tx.block_timestamp}; sender, type and payload match. Bob must still verify TX1 and TX2.`);
        } else if (response.status === 202) {
            output("recovery-tx-status", "TX2 submitted, but finalization not confirmed; Bob can verify later using its TX-ID.");
        } else if (tx.status === "finalized" && tx.success === true) {
            output("recovery-tx-status", "TX2 finalized but sender, transaction type or payload does not match.");
        } else {
            output("recovery-tx-status", "TX2 finalized but execution failed or could not be verified.");
        }
    } catch (error) {
        output("recovery-error", errorMessage(error));
        output("recovery-tx-status", "TX2 not confirmed; if submitted, check the transaction ID before retrying.");
    } finally {
        button.disabled = false;
    }
});

$("verify-recovery").addEventListener("click", async () => {
    const button = $("verify-recovery");
    button.disabled = true;
    output("recovery-error", "");
    output("recovery-verification-result", "Checking blockchain evidence...");
    try {
        const body = {
            registration_tx_id: $("registration-tx-id").value.trim(),
            recovery_tx_id: $("recovery-tx-id").value.trim(),
            challenge: $("bob-challenge").value.trim(),
            recovery_notification_time: $("recovery-notice-time").value.trim()
        };
        const response = await fetch("/api/recovery/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? `HTTP ${response.status}`);
        output("recovery-verification-result", result);
        output("recovery-verification-status", result.verified
            ? "VERIFIED: Concordium account-control continuity confirmed (Bob still decides in Proton)."
            : `NOT VERIFIED: ${result.failed_checks.join(", ")}`);
    } catch (error) {
        output("recovery-error", errorMessage(error));
        output("recovery-verification-status", "Verification could not be completed");
    } finally {
        button.disabled = false;
    }
});
