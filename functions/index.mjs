/**
 * functions/index.mjs
 *
 * Purpose: Public Firebase second-generation HTTPS entry point for stateless CPI MCP
 *     Streamable HTTP.
 * Called by: Invoked by remote MCP clients at the deployed mcp endpoint or by the Firebase
 *     emulator.
 * Dependencies / behavior: Uses firebase-functions, MCP server/node SDKs and the generated
 *     copy of src/mcp.mjs. Checks Origin and raw body length, then delegates to the shared
 *     server factory; no private keys or Proton credentials.
 */

/**
 * CPI Recovery Verification MCP Agent
 *
 * Firebase Cloud Functions, 2nd generation.
 * Stateless Streamable HTTP transport.
 */

import { onRequest } from "firebase-functions/v2/https";

import {
    createMcpHandler
} from "@modelcontextprotocol/server";

import {
    toNodeHandler
} from "@modelcontextprotocol/node";

import {
    createCpiMcpServer
} from "./src/mcp.mjs";


// Create the stateless MCP HTTP handler.

const handler = createMcpHandler(
    createCpiMcpServer
);

const nodeHandler = toNodeHandler(handler);

const MAX_REQUEST_SIZE = 16 * 1024;

const allowedOrigins = new Set();

if (process.env.FUNCTIONS_EMULATOR === "true") {
    allowedOrigins.add("http://127.0.0.1:6274");
    allowedOrigins.add("http://localhost:6274");
}

// Firebase HTTPS endpoint.

export const mcp = onRequest(
    {
        region: "europe-west1",
        memory: "256MiB",
        cpu: 1,
        minInstances: 0,
        maxInstances: 2,
        concurrency: 10,
        timeoutSeconds: 60,
        cors: false,
        invoker: "public"
    },

    async (req, res) => {

        // Validate HTTP Origin.
        const origin = req.headers["origin"];

        if (origin !== undefined &&
            !allowedOrigins.has(origin)) {

            res.status(403).send("Forbidden origin");
            return;
        }

        // Limit the incoming request body.
        if (req.rawBody &&
            req.rawBody.length > MAX_REQUEST_SIZE) {

            res.status(413).send("Request body too large");
            return;
        }

        // Delegate MCP communication to the SDK.
        try {

            await nodeHandler(req, res, req.body);

        } catch (error) {

            console.error("CPI HTTP handler failed", {
                errorType: error?.name ?? "UnknownError"
            });

            if (!res.headersSent) {
                res.status(500).send("Internal server error");
            } else if (!res.writableEnded) {
                res.end();
            }
        }
    }
);