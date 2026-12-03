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


// Firebase HTTPS endpoint.

export const mcp = onRequest(
    {
        region: "europe-west1",
        memory: "256MiB",
        cpu: 1,
        minInstances: 0,
        maxInstances: 2,
        concurrency: 10,
        timeoutSeconds: 60
    },

    async (req, res) => {

        await nodeHandler(
            req,
            res,
            req.body
        );

    }
);