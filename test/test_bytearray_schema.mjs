/**
 * test/test_bytearray_schema.mjs
 *
 * Purpose: Offline regression test for exact preservation of MCP-generated contract
 *     parameter bytes.
 * Called by: Executed by npm test or node test/test_bytearray_schema.mjs.
 * Dependencies / behavior: Uses Web SDK serializeSchemaType, serializeTypeValue and
 *     Parameter with Node assert. Tests the 112-byte setAgentURI fixture; does not access
 *     the wallet or blockchain.
 */

import assert from "node:assert/strict";

import {
    serializeSchemaType,
    serializeTypeValue,
    Parameter
} from "@concordium/web-sdk";

// Exact parameter_hex returned by build_set_agent_uri

const parameterHex =
    "08a306000000000000" +
    "0141000000" +
    "68747470733a2f2f6370692d7265636f766572792d76657269666965722e7765622e6170702f2e77656c6c2d6b6e6f776e2f6167656e742d636172642e6a736f6e" +
    "01" +
    "91fabde791095610e7d45fabe4824693c63aeecc3a2e65c947724123380d4f82";

// Validate hexadecimal input

assert.match(parameterHex, /^(?:[0-9a-f]{2})+$/);

// Construct a fixed-length ByteArray schema

const parameterLength = parameterHex.length / 2;

const schemaType = {
    type: "ByteArray",
    size: parameterLength
};

const schemaBytes = serializeSchemaType(schemaType);

// Convert Uint8Array to an exact ArrayBuffer

const rawSchema = Uint8Array.from(schemaBytes).buffer;

// Serialize the original hexadecimal string

const parameter = serializeTypeValue(
    parameterHex,
    rawSchema
);

const serializedHex = Parameter.toHexString(parameter);

// Display the results

console.log("Parameter length:", parameterLength);

console.log("Schema type:", schemaType);

console.log("Schema hex:",
    Buffer.from(schemaBytes).toString("hex"));

console.log("Schema Base64:",
    Buffer.from(schemaBytes).toString("base64"));

console.log("\nOriginal parameter:");
console.log(parameterHex);

console.log("\nSerialized parameter:");
console.log(serializedHex);

// Require byte-for-byte equality

assert.equal(serializedHex, parameterHex);

console.log("\nSUCCESS: Parameters are identical!");