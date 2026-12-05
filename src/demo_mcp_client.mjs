/** Minimal stateless Streamable HTTP client for the hosted CPI demo. */
export async function verifyViaMcp(args, fetcher = fetch) {
    let version = "2025-11-25";
    let session;
    let id = 0;
    async function send(method, params, notification = false) {
        const request = { jsonrpc: "2.0", method, params };
        if (!notification) request.id = ++id;
        const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "MCP-Protocol-Version": version };
        if (session) headers["Mcp-Session-Id"] = session;
        const response = await fetcher("/mcp", { method: "POST", headers, body: JSON.stringify(request), cache: "no-store", signal: AbortSignal.timeout(65000) });
        if (!response.ok) throw new Error(`MCP HTTP ${response.status}`);
        session = response.headers.get("Mcp-Session-Id") ?? session;
        if (notification) return;
        const type = response.headers.get("content-type") ?? "";
        let messages;
        if (type.includes("application/json")) messages = [await response.json()];
        else if (type.includes("text/event-stream")) {
            // Stateless CPI responses are finite SSE streams.
            messages = (await response.text()).split(/\r?\n\r?\n/).flatMap(event => {
                const data = event.split(/\r?\n/).filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
                return data ? [JSON.parse(data)] : [];
            });
        } else throw new Error("Unexpected MCP response format");
        const reply = messages.find(message => message.jsonrpc === "2.0" && message.id === request.id);
        if (!reply || reply.error || !reply.result) throw new Error(reply?.error?.message ?? "Missing MCP response");
        return reply.result;
    }
    const initialized = await send("initialize", { protocolVersion: version, capabilities: {}, clientInfo: { name: "cpi-hosted-demo", version: "1.0.0" } });
    if (typeof initialized.protocolVersion !== "string") throw new Error("Missing MCP protocol version");
    version = initialized.protocolVersion;
    await send("notifications/initialized", {} , true);
    const result = await send("tools/call", { name: "verify_recovery_evidence", arguments: args });
    if (result.isError) throw new Error(result.content?.[0]?.text ?? "MCP tool error");
    const evidence = result.structuredContent;
    if (typeof evidence?.verified !== "boolean" || !Array.isArray(evidence.failed_checks)) throw new Error("Invalid MCP evidence response");
    return evidence;
}
