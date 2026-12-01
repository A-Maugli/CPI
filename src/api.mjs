import { createServer } from "node:http";
import { get_signer } from "./get_signer.mjs";

const PORT = 3001;

function respond(res, status, data) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    res.end(JSON.stringify(data));
}

const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");

    const match = url.pathname.match(
        /^\/api\/transaction\/([0-9a-fA-F]{64})$/
    );

    if (req.method !== "GET" || !match) {
        return respond(res, 404, {
            error: "Unknown API endpoint"
        });
    }

    try {
        const result = await get_signer(match[1]);
        respond(res, 200, result);

    } catch (error) {
        console.error("API error:", error);

        respond(res, 502, {
            error: "Concordium transaction lookup failed",
            detail: error.message
        });
    }
});

server.listen(PORT, "127.0.0.1", () => {
    console.log(`CPI API: http://127.0.0.1:${PORT}`);
});
