/**
 * test/test_register_data.mjs
 *
 * Purpose: Manual live diagnostic for unsigned Register Data transaction construction.
 * Called by: Run node test/test_register_data.mjs; not part of npm test.
 * Dependencies / behavior: Uses register_data.mjs and Web SDK; queries the Testnet account
 *     nonce and prints the unsigned transaction. Does not sign or submit.
 */

import { Transaction } from "@concordium/web-sdk";
import { create_register_data } from "../src/register_data.mjs";
import { REGISTER_PAYLOAD, textHex } from "../src/recovery_protocol.mjs";

const sender =
    "4HHsFVpw74SUfzrZSZB4gJEbA6TK53c5oYmUVD4s6ZURFj1Ea3";

const data = REGISTER_PAYLOAD;

try {
    const transaction = await create_register_data(
        sender,
        data
    );

    console.log("Register Data transaction created");
    console.log("Sender:", sender);
    console.log("Data:", data);
    console.log("Data hex:", textHex(data));
    console.log("Total energy:", Transaction.getEnergyCost(transaction).toString());

    // Display the unsigned transaction in SDK JSON format.
    console.dir(Transaction.toJSON(transaction), {
        depth: 6
    });

} catch (error) {
    console.error("Error:", error.message);
    process.exitCode = 1;
}