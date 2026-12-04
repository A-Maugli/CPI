/**
 * test/test_get_transaction_evidence.mjs
 *
 * Purpose: Manual live diagnostic of normalized transaction evidence.
 * Called by: Run node test/test_get_transaction_evidence.mjs <transaction_id>; not part of npm test.
 * Dependencies / behavior: Uses get_transaction_evidence.mjs and the Testnet gRPC connection. Reads
 *     public transaction data; no signing or fee.
 */

import { get_transaction_evidence } from "../src/get_transaction_evidence.mjs";

const tx_id = process.argv[2];

if (!tx_id) {
    console.error("Usage: node test/test_get_transaction_evidence.mjs <transaction_id>");
    process.exitCode = 1;
} else {
    try {
        const result = await get_transaction_evidence(tx_id);

        console.log(JSON.stringify(result, null, 2));
    } catch (error) {
        console.error("Error:", error.message);
        process.exitCode = 1;
    }
}

/**
 Example usage:

 node test/test_get_transaction_evidence.mjs 9f4a5a177af4a672d0f2999e42434e51fa912001e0eda7c514e8984554bf6c67
{
  "transaction_id": "9f4a5a177af4a672d0f2999e42434e51fa912001e0eda7c514e8984554bf6c67",
  "status": "finalized",
  "success": true,
  "sender": "3v1JUB1R1JLFtcKvHqD9QFqe2NXeBF53tp69FLPHYipTjNgLrV",
  "transaction_type": "transfer",
  "block_hash": "b88071e8fcc9a1f4ca053e8e76b61db9ef507f905df44b37f3ceaf5c847a4ddf",
  "block_height": "51154350",
  "block_timestamp": "2026-11-22T17:08:12.623Z"
}

concordium-client transaction register-data ^
--string "CPI:V1:REGISTER" ^
--sender 4HHsFVpw74SUfzrZSZB4gJEbA6TK53c5oYmUVD4s6ZURFj1Ea3 ^
--grpc-ip grpc.testnet.concordium.com ^
--grpc-port 20000 ^
--secure

node test/test_get_transaction_evidence.mjs 71160a519e41091f6cffa7c390238b7d8343379d5ea0edb9c38c213c5677618c
{
  "transaction_id": "71160a519e41091f6cffa7c390238b7d8343379d5ea0edb9c38c213c5677618c",
  "status": "finalized",
  "success": true,
  "sender": "4HHsFVpw74SUfzrZSZB4gJEbA6TK53c5oYmUVD4s6ZURFj1Ea3",
  "transaction_type": "registerData",
  "block_hash": "a29d5093c1fd56717084092377dcd39517b9ad998e27e1b1ae68d90939b50791",
  "block_height": "51549148",
  "block_timestamp": "2026-12-01T20:36:41.809Z",
  "registered_data_hex": "6f4350493a56313a5245474953544552",
  "registered_data_text": "oCPI:V1:REGISTER"
}

<nul set /p "=CPI:V1:REGISTER" > register.dat
concordium-client transaction register-data ^  
--raw register.dat ^  --sender loocalnet ^  
--grpc-ip grpc.testnet.concordium.com ^  --grpc-port 20000 ^  --secure

node test/test_get_transaction_evidence.mjs 7439a3b23f57a26cdce323c7eb2a5faa1a31eac2ccce0cf65785d824697cccf0
{
  "transaction_id": "7439a3b23f57a26cdce323c7eb2a5faa1a31eac2ccce0cf65785d824697cccf0",
  "status": "finalized",
  "success": true,
  "sender": "4HHsFVpw74SUfzrZSZB4gJEbA6TK53c5oYmUVD4s6ZURFj1Ea3",
  "transaction_type": "registerData",
  "block_hash": "3b4ea17d0e3d9ba26c02f4324cb49968821c6ff126bc50ce850e670fb4a6d41c",
  "block_height": "51549639",
  "block_timestamp": "2026-12-01T20:53:03.809Z",
  "registered_data_hex": "4350493a56313a5245474953544552",
  "registered_data_text": "CPI:V1:REGISTER"
}
*/