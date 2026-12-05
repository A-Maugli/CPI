import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyViaMcp } from '../src/demo_mcp_client.mjs';

for (const sse of [false, true]) {
    test(`MCP handshake and tool result (${sse ? 'SSE' : 'JSON'})`, async () => {
        const calls = [];
        const args = { challenge: 'example' };
        const result = await verifyViaMcp(args, async (url, options) => {
            assert.equal(url, '/mcp');
            const req = JSON.parse(options.body);
            calls.push(req.method);
            if (req.method === 'notifications/initialized') return new Response(null, { status: 202 });
            if (req.method === 'tools/call') assert.deepEqual(req.params, { name: 'verify_recovery_evidence', arguments: args });
            const reply = JSON.stringify({ jsonrpc: '2.0', id: req.id, result: req.method === 'initialize' ? { protocolVersion: '2025-11-25' } : { structuredContent: { verified: false, failed_checks: ['same_sender'] } } });
            return new Response(sse ? `event: message\ndata: ${reply}\n\n` : reply, { headers: { 'Content-Type': sse ? 'text/event-stream' : 'application/json' } });
        });
        assert.equal(result.verified, false);
        assert.deepEqual(calls, ['initialize', 'notifications/initialized', 'tools/call']);
    });
}
test('HTTP failure is not negative evidence', async () => {
    await assert.rejects(verifyViaMcp({}, async () => new Response(null, { status: 403 })), /403/);
});
