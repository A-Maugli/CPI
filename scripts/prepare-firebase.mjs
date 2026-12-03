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
    "mcp.mjs",
    "mcp_recovery.mjs",
    "verify_recovery.mjs",
    "recovery_protocol.mjs",
    "get_signer.mjs",
    "concordium.mjs"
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