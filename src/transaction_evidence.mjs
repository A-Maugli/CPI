/** Pure predicates shared by the submission checks and the CPI recovery verifier. */
export function checkRegisterDataEvidence(transaction, expectedPayloadHex) {
    const actualPayloadHex = transaction?.registered_data_hex;
    return {
        finalized: transaction?.status === "finalized",
        success: transaction?.success === true,
        type: transaction?.transaction_type === "registerData",
        payload: typeof actualPayloadHex === "string" &&
            actualPayloadHex.toLowerCase() === expectedPayloadHex
    };
}

/** Exact nonempty account-address comparison; not a natural-person identity check. */
export function matchesSender(transaction, expectedSender) {
    return typeof expectedSender === "string" && expectedSender.length > 0 &&
        transaction?.sender === expectedSender;
}
