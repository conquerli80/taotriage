// TaoTriage MCP server — zero-dependency, stdio JSON-RPC 2.0.
// Lets coding agents (Claude Code, Cursor, …) call the same diagnoses the
// web UI shows. Read-only public data, no keys, nothing to sign.
//
//   node mcp.mjs
//   MCP client config: { "command": "node", "args": ["mcp.mjs"] }
import { createInterface } from 'node:readline';
import { subnetHealth, diagnoseSubnet, searchKnowledge, routeQuestion,
  lookupNeuron, analyzeTrend } from './src/core.mjs';
import { KB } from './src/knowledge.mjs';

const fetchJson = async url => {
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`upstream HTTP ${r.status} for ${url}`);
  return r.json();
};
const netuidArg = v => {
  if (!/^\d{1,5}$/.test(String(v ?? ''))) throw new Error('netuid must be an integer, e.g. 64');
  return String(v);
};

export const TOOLS = [
  { name: 'diagnose_subnet',
    description: 'Plain-language health diagnosis of a Bittensor subnet (score with evidence, findings, next actions). Live public data.',
    inputSchema: { type: 'object', properties: { netuid: { type: 'integer', description: 'Subnet id, e.g. 64' } }, required: ['netuid'] } },
  { name: 'lookup_neuron',
    description: 'Diagnose one neuron by hotkey/coldkey/UID on a subnet: peer rank (ties stated), why incentive/dividends may be 0, deregistration exposure. Live public metagraph.',
    inputSchema: { type: 'object', properties: {
      netuid: { type: 'integer' }, query: { type: 'string', description: 'Hotkey, coldkey, or UID' } },
      required: ['netuid', 'query'] } },
  { name: 'subnet_trend',
    description: 'Alpha-price history trend for a subnet: direction, slope/day, range, sparkline points.',
    inputSchema: { type: 'object', properties: {
      netuid: { type: 'integer' }, days: { type: 'integer', description: '2–365, default 30' } },
      required: ['netuid'] } },
  { name: 'ask_docs',
    description: 'Cited answer from the curated Bittensor knowledge base (vtrust, tempo, deregistration, keys…). Says so when it does not know. Works offline.',
    inputSchema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'] } },
];

export async function callTool(name, args = {}) {
  if (name === 'ask_docs') {
    const q = String(args.question || '');
    return { question: q, route: routeQuestion(q), answers: searchKnowledge(q, KB) };
  }
  if (name === 'diagnose_subnet') {
    const netuid = netuidArg(args.netuid);
    const j = await fetchJson('https://api.metagraph.sh/api/v1/subnets');
    const s = (j.data?.subnets || []).find(x => String(x.netuid) === netuid);
    if (!s) throw new Error(`subnet ${netuid} not found in registry`);
    return { subnet: { netuid: s.netuid, name: s.name }, health: subnetHealth(s), findings: diagnoseSubnet(s) };
  }
  if (name === 'lookup_neuron') {
    const netuid = netuidArg(args.netuid);
    const q = String(args.query || '');
    if (!q) throw new Error('query (hotkey/coldkey/UID) is required');
    const result = lookupNeuron(await fetchJson(`https://api.taoswap.org/metagraph/${netuid}/`), q);
    return { source: 'api.taoswap.org (live, read-only)', ...result };
  }
  if (name === 'subnet_trend') {
    const netuid = netuidArg(args.netuid);
    const days = Math.min(Math.max(+args.days || 30, 2), 365);
    const j = await fetchJson(`https://api.taoswap.org/subnet-price-history/?netuid=${netuid}&resolution=D&limit=${days}`);
    const { series, ...trend } = analyzeTrend(j.results || [], { label: `SN${netuid} alpha price (TAO)` });
    return { source: 'api.taoswap.org (live, read-only)', netuid: +netuid, days, trend };
  }
  throw new Error(`unknown tool: ${name}`);
}

/** One JSON-RPC message in, one response object (or null) out. Testable. */
export async function handleMessage(msg) {
  const reply = result => ({ jsonrpc: '2.0', id: msg.id ?? null, result });
  try {
    if (msg.method === 'initialize') return reply({
      protocolVersion: msg.params?.protocolVersion || '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'taotriage', version: '0.2.0' } });
    if (msg.method === 'notifications/initialized') return null;
    if (msg.method === 'ping') return reply({});
    if (msg.method === 'tools/list') return reply({ tools: TOOLS });
    if (msg.method === 'tools/call') {
      const out = await callTool(msg.params?.name, msg.params?.arguments || {});
      return reply({ content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] });
    }
    return { jsonrpc: '2.0', id: msg.id ?? null,
      error: { code: -32601, message: `method not found: ${msg.method}` } };
  } catch (e) {
    if (msg.method === 'tools/call') return reply({
      content: [{ type: 'text', text: `Error: ${e.message}` }], isError: true });
    return { jsonrpc: '2.0', id: msg.id ?? null,
      error: { code: -32603, message: String(e.message || e) } };
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const rl = createInterface({ input: process.stdin });
  rl.on('line', async line => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return; }
    const res = await handleMessage(msg);
    if (res) process.stdout.write(JSON.stringify(res) + '\n');
  });
}
