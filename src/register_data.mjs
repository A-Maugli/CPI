/**
 * src/register_data.mjs
 *
 * Purpose: Standalone Node.js helpers to build unsigned Register Data transactions and
 *     optionally sign and submit them.
 * Called by: create_register_data is exercised by test/test_register_data.mjs;
 *     send_register_data requires an externally supplied signer. Not used by the current
 *     browser or MCP flow.
 * Dependencies / behavior: Uses the Web SDK transaction builder and testnet_client.mjs for
 *     nonce lookup, submission and finalization. Does not store or derive private keys.
 */

import {
    AccountAddress,
    DataBlob,
    Transaction
} from "@concordium/web-sdk";

import { client } from "./testnet_client.mjs";

/**
 * Build an unsigned Concordium Register Data transaction.
 *
 * @param {string} sender - Concordium account address
 * @param {string|Uint8Array} data - Raw bytes or UTF-8 text
 * @returns {Promise<object>} Unsigned SDK transaction
 */
export async function create_register_data(sender, data) {

    const address = AccountAddress.fromBase58(sender);

    const bytes = typeof data === "string"
        ? Buffer.from(data, "utf8")
        : Buffer.from(data);

    if (bytes.length === 0 || bytes.length > 256) {
        throw new Error("Registered data must be 1–256 bytes");
    }

    const nextNonce = await client.getNextAccountNonce(address);

    const transaction = Transaction
        .registerData({
            data: new DataBlob(bytes)
        })
        .addMetadata({
            sender: address,
            nonce: nextNonce.nonce
        })
        .build();

    return transaction;
}

/**
 * Sign and submit a Register Data transaction.
 *
 * The signer is supplied externally.
 * CPI does not store or derive private keys.
 */
export async function send_register_data(transaction, signer) {

    const signed = await Transaction.signAndFinalize(
        transaction,
        signer
    );

    const txHash = await client.sendTransaction(signed);

    const outcome = await client.waitForTransactionFinalization(
        txHash
    );

    return {
        transaction_id: txHash.toString(),
        status: outcome.status,
        outcome
    };
}
