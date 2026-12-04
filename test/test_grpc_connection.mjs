/**
 * test/test_grpc_connection.mjs
 *
 * Purpose: Command-line connectivity diagnostic for Concordium Testnet.
 * Called by: Executed by npm run test:grpc (or npm start); not an HTTP server or MCP entry point.
 * Dependencies / behavior: Uses testnet_client.mjs to print consensus and finalized block
 *     information.
 */

import { client } from "../src/testnet_client.mjs";

console.log("CPI Trusted Recovery Verifier");

try {
    const info = await client.getConsensusStatus();
    const block = await client.getBlockInfo(info.lastFinalizedBlock);

    console.log("Connected to Concordium Testnet");
    console.log("Best block:", info.bestBlock.toString());
    console.log("Last finalized block:", block.blockHash.toString());
    console.log("Block height:        ", block.blockHeight.toString());
    console.log("Block timestamp:     ", block.blockSlotTime.toISOString());

    console.log("Best block height:     ", info.bestBlockHeight.toString());
    console.log("Finalized block height:", info.lastFinalizedBlockHeight.toString());
} catch (error) {
    console.error("Concordium connection failed:", error.message);
    process.exitCode = 1;
}