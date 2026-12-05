import { verifyViaMcp } from "./demo_mcp_client.mjs";
/** Bob's challenge and evidence verification, and Alice's recovery (TX2). */
import { createChallenge, recoveryPayload } from "./recovery_protocol.mjs";
import { $, output, errorMessage, requestJson, submitData } from "./demo_wallet.mjs";

$("create-challenge").addEventListener("click", () => {
    output("challenge-error", "");
    try { output("generated-challenge", createChallenge()); }
    catch (error) { output("challenge-error", errorMessage(error)); }
});

$("submit-recovery").addEventListener("click", () => {
    output("recovery-error", "");
    try {
        const challenge = $("alice-challenge").value.trim();
        const payload = recoveryPayload(challenge);
        return submitData({ payload, kind: "recovery", challenge, prefix: "recovery" });
    } catch (error) {
        output("recovery-error", errorMessage(error));
        output("recovery-status", "Invalid challenge; no new TX2 submitted. Previous output, if any, is retained.");
    }
});

const verificationFields = ["registration-tx-id", "recovery-tx-id", "bob-challenge", "recovery-notice-time"];
for (const id of verificationFields) {
    $(id).addEventListener("input", () => {
        output("recovery-verification-status", "Inputs changed; verify again.");
        output("recovery-verification-result", "");
        output("verification-error", "");
    });
}

$("verify-recovery").addEventListener("click", async () => {
    const button = $("verify-recovery");
    if (button.disabled) return;
    button.disabled = true;
    for (const id of verificationFields) $(id).disabled = true;
    output("verification-error", "");
    output("recovery-verification-status", "Checking blockchain evidence...");
    output("recovery-verification-result", "");
    try {
        const body = {
            registration_tx_id: $("registration-tx-id").value.trim(),
            recovery_tx_id: $("recovery-tx-id").value.trim(),
            challenge: $("bob-challenge").value.trim(),
            recovery_notification_time: $("recovery-notice-time").value.trim()
        };
        const result = import.meta.env.PROD ? await verifyViaMcp(body) : (await requestJson("/api/recovery/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        })).data;
        output("recovery-verification-result", result);
        output("recovery-verification-status", result.verified
            ? "VERIFIED: Concordium account-control continuity confirmed (Bob still decides in Proton)."
            : `NOT VERIFIED: ${result.failed_checks.join(", ")}`);
    } catch (error) {
        output("verification-error", errorMessage(error));
        output("recovery-verification-status", "Verification could not be completed.");
    } finally {
        for (const id of verificationFields) $(id).disabled = false;
        button.disabled = false;
    }
});
