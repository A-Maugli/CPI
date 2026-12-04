/**
 * src/testnet_client.mjs
 *
 * Purpose: Shared read-only Concordium Testnet gRPC connection (also usable by transaction
 *     helpers).
 * Called by: Imported by get_transaction_evidence.mjs, demo_api.mjs, test/test_grpc_connection.mjs and register_data.mjs; copied
 *     into the Firebase source package.
 * Dependencies / behavior: Uses the Node.js Concordium SDK with TLS and a 15-second RPC
 *     timeout. Contains no wallet credentials.
 */

import {
    ConcordiumGRPCNodeClient,
    credentials
} from "@concordium/web-sdk/nodejs";

export const client = new ConcordiumGRPCNodeClient(
    "grpc.testnet.concordium.com",
    20000,
    credentials.createSsl(),
    { timeout: 15000 }
);