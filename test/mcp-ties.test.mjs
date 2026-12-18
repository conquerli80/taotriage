import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookupNeuron, analyzeTrend } from '../src/core.mjs';
import { DEMO_METAGRAPH } from '../src/fixtures.mjs';
import { handleMessage, TOOLS } from '../mcp.mjs';

test('tied incentive=0 rank states the tie instead of flattering', () => {
  // 20 miners, 18 tied at incentive 0: competition rank must not read as top.
  const rows = Array.from({ length: 20 }, (_, i) => ({
    uid: i, hotkey: '5' + 'A'.repeat(47), type: 'miner',
    incentive: i < 2 ? 0.4 - i * 0.1 : 0, ip: '203.0.113.1', port: 8091 }));
  const r = lookupNeuron(rows, '5');
  assert.equal(r.context.tiedCount, 18);
  assert.match(r.summary, /tied with 17 others/);
  const bottom = r.findings.find(f => /Bottom decile/.test(f.title));
  assert.ok(bottom && /percentile 0/.test(bottom.evidence) && /tied with 17/.test(bottom.evidence));
  const demo = lookupNeuron(DEMO_METAGRAPH, '3');
  assert.ok(demo.context.tiedCount >= 1);
});

test('bare-number trend reports per-point, never invents per-day', () => {
  const t = analyzeTrend([1, 2, 3, 4, 5], { label: 'x' });
  assert.equal(t.days, null);
  assert.equal(t.slopePerDay, null);
  assert.equal(t.slopePerPoint, 1);
  assert.match(t.summary, /5 points \(no timestamps given\)/);
  assert.doesNotMatch(t.summary, /\/day/);
});

test('MCP handshake, tool list, offline ask, honest errors', async () => {
  const init = await handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.serverInfo.name, 'taotriage');
  const list = await handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepEqual(list.result.tools.map(t => t.name),
    ['diagnose_subnet', 'lookup_neuron', 'subnet_trend', 'ask_docs']);
  assert.equal(TOOLS.length, 4);
  const ask = await handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: { name: 'ask_docs', arguments: { question: 'What is vtrust?' } } });
  const payload = JSON.parse(ask.result.content[0].text);
  assert.ok(payload.answers.length && payload.answers[0].source.startsWith('https://'));
  const bad = await handleMessage({ jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'diagnose_subnet', arguments: { netuid: 'abc' } } });
  assert.equal(bad.result.isError, true);
  const unknown = await handleMessage({ jsonrpc: '2.0', id: 5, method: 'nope' });
  assert.equal(unknown.error.code, -32601);
});
