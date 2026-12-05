/**
 * scripts/prepare-firebase.mjs
 *
 * Purpose: Generate the Firebase deployment source directory from authoritative CPI
 *     modules.
 * Called by: Invoked by the functions predeploy hook in firebase.json; may also be run
 *     manually with node scripts/prepare-firebase.mjs.
 * Dependencies / behavior: Uses Node filesystem/path APIs; deletes and rebuilds
 *     functions/src from an explicit nine-file allowlist. Edit root src files, not
 *     generated copies.
 */

import {
    mkdir,
    copyFile,
    rm
} from "node:fs/promises";

import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = fileURLToPath(
    new URL("../", import.meta.url)
);

const destination = join(root, "functions", "src");

const files = [
    "demo_api.mjs",
    "mcp.mjs",
    "mcp_recovery.mjs",
    "verify_recovery.mjs",
    "recovery_protocol.mjs",
    "validation.mjs",
    "transaction_evidence.mjs",
    "get_transaction_evidence.mjs",
    "testnet_client.mjs"
];

// Remove previously generated files.
await rm(destination, {
    recursive: true,
    force: true
});

await mkdir(destination, {
    recursive: true
});

// Copy only the explicitly permitted source files.
for (const file of files) {

    const source = join(root, "src", file);
    const target = join(destination, file);

    await copyFile(source, target);

    console.log(`Copied: ${file}`);
}

console.log("CPI Firebase source prepared.");