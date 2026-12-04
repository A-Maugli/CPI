/**
 * src/get_transaction_evidence.mjs
 *
 * Purpose: Retrieve and normalize blockchain transaction evidence.
 * Called by: Called by demo_api.mjs, verify_recovery.mjs (default lookup), and
 *     test/test_get_transaction_evidence.mjs.
 * Dependencies / behavior: Uses testnet_client.mjs and the Web SDK to retrieve finalized
 *     account transaction outcomes, sender, block time and raw Register Data bytes. Does
 *     not itself validate the full CPI protocol.
 */

import {
    TransactionHash,
    AccountAddress
} from "@concordium/web-sdk";

import { validateTransactionId } from "./validation.mjs";
import { client } from "./testnet_client.mjs";

// Convert SDK binary data into a Node.js Buffer.
function toBuffer(value) {
    if (Buffer.isBuffer(value))
        return value;

    if (value instanceof Uint8Array)
        return Buffer.from(value);

    if (value?.buffer instanceof Uint8Array)
        return Buffer.from(value.buffer);

    return null;
}

// Decode UTF-8 only when the bytes form valid UTF-8.
function decodeUtf8(bytes) {
    try {
        return new TextDecoder("utf-8", {
            fatal: true
        }).decode(bytes);
    } catch {
        return null;
    }
}

export async function get_transaction_evidence(tx_id) {

    // Validate the transaction hash.
    validateTransactionId(tx_id);

    const txHash = TransactionHash.fromHexString(tx_id);
    const status = await client.getBlockItemStatus(txHash);

    // Only finalized transactions are accepted.
    if (status.status !== "finalized") {
        return {
            transaction_id: tx_id,
            status: status.status,
            verified: false
        };
    }

    const { blockHash, summary } = status.outcome;

    if (!summary) {
        throw new Error("Unknown transaction outcome");
    }

    // Only account transactions have a sender account.
    if (summary.type !== "accountTransaction") {
        return {
            transaction_id: tx_id,
            status: "finalized",
            verified: false,
            reason: "Not an account transaction"
        };
    }

    const block = await client.getBlockInfo(blockHash);

    const success = summary.transactionType !== "failed";

    const result = {
        transaction_id: tx_id,
        status: "finalized",
        success,
        sender: AccountAddress.toBase58(summary.sender),
        transaction_type: summary.transactionType,
        block_hash: blockHash.toString(),
        block_height: block.blockHeight.toString(),
        block_timestamp: block.blockSlotTime.toISOString()
    };

    // Register Data transactions produce a data-registered effect.
    if (success && summary.transactionType === "registerData") {

        const registered = summary.dataRegistered;

        if (registered?.tag === "DataRegistered" &&
            typeof registered.data === "string") {

            const hex = registered.data;
            const bytes = Buffer.from(hex, "hex");

            result.registered_data_hex = hex;
            result.registered_data_text = decodeUtf8(bytes);

        } else {
            result.registered_data_hex = null;
            result.registered_data_text = null;
            result.data_extraction = "unresolved";
        }
    }   
    return result; 
}
