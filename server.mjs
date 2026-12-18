// Zero-dependency static server + JSON API for agents.
//   node server.mjs                       -> http://localhost:8787
//   GET  /api/health?netuid=1             -> live subnet diagnosis (metagraph.sh)
//   GET  /api/neuron?netuid=64&q=<hotkey|coldkey|uid>
//                                         -> live neuron lookup (Taoswap metagraph)
//   GET  /api/trend?netuid=64&days=30     -> alpha-price history trend (Taoswap candles)
//   GET  /api/ask?q=vtrust                -> cited knowledge answer
//   POST /api/lookup {payload|rows, query, subnet?}  -> offline neuron lookup
//   POST /api/trend  {series, label?}                -> offline trend analysis
// Live routes proxy public read-only APIs (no keys). Offline routes need no
// network at all, which is also how the tests and the demo fallback work.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { subnetHealth, diagnoseSubnet, searchKnowledge, routeQuestion,
  lookupNeuron, analyzeTrend } from './src/core.mjs';
import { KB } from './src/knowledge.mjs';
const port = process.env.PORT || 8787;
const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.md': 'text/markdown', '.png': 'image/png' };
// Only the app itself is public: page, its modules, screenshots. Source of
// the server, tests and submission docs are not served.
const isPublic = path => path === '/index.html' || path === '/README.md'
  || /^\/src\/[\w.-]+\.mjs$/.test(path) || /^\/screenshots\/[\w.-]+\.png$/.test(path);
const fetchJson = async url => {
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Object.assign(new Error(`upstream HTTP ${r.status}`), { upstream: true });
  return r.json();
};

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 2_000_000) throw new Error('body too large (2MB cap)');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const json = (o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o, null, 2)); };
  try {
    if (u.pathname === '/api/ask') {
      const q = u.searchParams.get('q') || '';
      return json({ question: q, route: routeQuestion(q), answers: searchKnowledge(q, KB) });
    }
    if (u.pathname === '/api/subnets') {
      // Same-origin proxy so the UI stays live where direct browser egress
      // to the registry is blocked (CORS/region); static hosting skips this.
      const j = await fetchJson('https://api.metagraph.sh/api/v1/subnets');
      return json({ source: 'api.metagraph.sh via local proxy (live, read-only)',
        data: { subnets: j.data?.subnets || [] } });
    }
    if (u.pathname === '/api/health') {
      const netuid = u.searchParams.get('netuid');
      if (!/^\d{1,5}$/.test(netuid || ''))
        return json({ error: 'usage: /api/health?netuid=64' }, 400);
      const j = await fetchJson('https://api.metagraph.sh/api/v1/subnets');
      const s = (j.data?.subnets || []).find(x => String(x.netuid) === netuid);
      if (!s) return json({ error: 'subnet not found', netuid }, 404);
      return json({ subnet: { netuid: s.netuid, name: s.name }, health: subnetHealth(s), findings: diagnoseSubnet(s) });
    }
    if (u.pathname === '/api/neuron') {
      const netuid = u.searchParams.get('netuid');
      const q = u.searchParams.get('q') || '';
      if (!/^\d{1,5}$/.test(netuid || '') || !q)
        return json({ error: 'usage: /api/neuron?netuid=64&q=<hotkey|coldkey|uid>' }, 400);
      const result = lookupNeuron(await fetchJson(`https://api.taoswap.org/metagraph/${netuid}/`), q);
      return json({ source: 'api.taoswap.org (live, read-only)', ...result }, result.found ? 200 : 404);
    }
    if (u.pathname === '/api/trend' && req.method === 'GET') {
      const netuid = u.searchParams.get('netuid');
      const days = Math.min(Math.max(+u.searchParams.get('days') || 30, 2), 365);
      if (!/^\d{1,5}$/.test(netuid || ''))
        return json({ error: 'usage: /api/trend?netuid=64&days=30' }, 400);
      const j = await fetchJson(`https://api.taoswap.org/subnet-price-history/?netuid=${netuid}&resolution=D&limit=${days}`);
      const { series, ...trend } = analyzeTrend(j.results || [], { label: `SN${netuid} alpha price (TAO)` });
      return json({ source: 'api.taoswap.org (live, read-only)', netuid: +netuid, days, trend });
    }
    if (u.pathname === '/api/lookup' && req.method === 'POST') {
      const body = await readJsonBody(req);
      return json(lookupNeuron(body.payload ?? body.rows ?? [], body.query ?? '', body.subnet ?? {}));
    }
    if (u.pathname === '/api/trend' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const { series, ...trend } = analyzeTrend(body.series ?? [], { label: body.label || 'value' });
      return json(trend);
    }
    const path = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (!isPublic(path)) return json({ error: 'not found', path }, 404);
    const body = await readFile(new URL('.' + path, import.meta.url));
    res.writeHead(200, { 'content-type': types[path.slice(path.lastIndexOf('.'))] || 'text/plain' });
    res.end(body);
  } catch (e) {
    const upstream = e.upstream || e.name === 'TimeoutError' || e.name === 'AbortError';
    json({ error: upstream ? `live data source unreachable: ${e.message}` : String(e.message || e),
      hint: upstream ? 'offline routes still work: GET /api/ask, POST /api/lookup, POST /api/trend' : undefined },
      upstream ? 502 : 500);
  }
}).listen(port, () => console.log(`TaoTriage on http://localhost:${port}`));
