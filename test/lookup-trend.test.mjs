import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSS58, isSS58Address, normalizeNeuron, extractNeuronRows,
  findNeurons, neuronContext, lookupNeuron, normalizeSeries, sparklinePoints,
  analyzeTrend, healthTrend, recordSnapshot, routeQuestion } from '../src/core.mjs';
import { DEMO_METAGRAPH, DEMO_CANDLES, DEMO_HEALTH_SNAPSHOTS } from '../src/fixtures.mjs';

const zeroMiner = DEMO_METAGRAPH.neurons.find(n => n.uid === 3);
const topMiner = DEMO_METAGRAPH.neurons.find(n => n.uid === 2);

test('SS58 shape validation accepts demo keys, rejects typos', () => {
  assert.ok(isSS58Address(zeroMiner.hotkey));
  assert.equal(zeroMiner.hotkey.length, 48);
  assert.ok(!validateSS58(zeroMiner.hotkey.slice(0, 47)).valid);
  assert.ok(!validateSS58('0' + zeroMiner.hotkey.slice(1)).valid);
  assert.ok(!validateSS58('1' + zeroMiner.hotkey.slice(1)).valid);
  assert.match(validateSS58('5abc').reason, /48/);
});

test('normalizeNeuron maps Taoswap fields incl. blocks-since-update', () => {
  const n = normalizeNeuron({ uid: 7, hotkey: '5x', type: 'validator', is_validator: true,
    vtrust: 0.9, incentive: 0, dividends: 0.1, stake: '1234.5',
    updated_at_block: 1000, last_update_block: 900, last_update: 100 });
  assert.equal(n.isValidator, true);
  assert.equal(n.stake, 1234.5);
  assert.equal(n.blocksSinceUpdate, 100);
});

test('extractNeuronRows handles API payload shapes', () => {
  assert.equal(extractNeuronRows(DEMO_METAGRAPH).length, 12);
  assert.equal(extractNeuronRows(DEMO_METAGRAPH.neurons).length, 12);
  assert.equal(extractNeuronRows({ data: { neurons: [1] } }).length, 1);
  assert.deepEqual(extractNeuronRows(null), []);
});

test('lookup by hotkey explains incentive 0 with no-axon evidence', () => {
  const r = lookupNeuron(DEMO_METAGRAPH, zeroMiner.hotkey);
  assert.equal(r.found, true);
  assert.equal(r.neuron.uid, 3);
  assert.ok(r.findings.some(f => f.severity === 'bad' && /no axon/i.test(f.evidence)));
  assert.ok(r.findings.some(f => /% of miners/.test(f.evidence)));
  assert.match(r.summary, /UID 3 is a miner/);
});

test('lookup by UID and coldkey; prefix and identity search work', () => {
  assert.equal(lookupNeuron(DEMO_METAGRAPH, '2').neuron.hotkey, topMiner.hotkey);
  assert.equal(lookupNeuron(DEMO_METAGRAPH, topMiner.coldkey).neuron.uid, 2);
  assert.equal(findNeurons(DEMO_METAGRAPH, topMiner.hotkey.slice(0, 10)).length, 1);
  assert.equal(findNeurons(DEMO_METAGRAPH, 'demo validator a')[0].uid, 0);
});

test('lookup miss is honest and points at netuid/coldkey mix-ups', () => {
  const r = lookupNeuron(DEMO_METAGRAPH, '5' + 'Z'.repeat(47));
  assert.equal(r.found, false);
  assert.match(r.summary, /another subnet/);
  assert.equal(r.addressCheck.valid, true);
  assert.match(lookupNeuron([], '2').summary, /No neuron rows/);
});

test('neuron context ranks peers and flags bottom decile', () => {
  const ctx = neuronContext(DEMO_METAGRAPH, normalizeNeuron(topMiner));
  assert.equal(ctx.rank, 1);
  assert.equal(ctx.minerCount, 10);
  assert.equal(ctx.zeroIncentiveShare, 10);
  const bottom = lookupNeuron(DEMO_METAGRAPH, '3');
  assert.equal(bottom.context.bottomDecile, true);
  assert.ok(bottom.findings.some(f => /deregistration exposure/i.test(f.title)));
});

test('low-vtrust stale validator diagnosed from demo data', () => {
  const r = lookupNeuron(DEMO_METAGRAPH, '1');
  assert.ok(r.findings.some(f => /trust below/i.test(f.title)));
  assert.ok(r.findings.some(f => /stale validator/i.test(f.title)));
});

test('router detects hotkey and trend intents', () => {
  const r = routeQuestion(`why is ${zeroMiner.hotkey} not earning on SN64`);
  assert.equal(r.intent, 'lookup-neuron');
  assert.equal(r.query, zeroMiner.hotkey);
  assert.deepEqual(routeQuestion('SN64 trend last 30 days'),
    { intent: 'subnet-trend', netuid: 64 });
});

test('normalizeSeries reads candles (unix seconds) sorted and deduped', () => {
  const s = normalizeSeries([...DEMO_CANDLES].reverse());
  assert.equal(s.length, 30);
  assert.ok(s[0].t < s[29].t);
  assert.equal(s[0].value, DEMO_CANDLES[0].close);
  assert.equal(normalizeSeries([{ t: 1, value: 2 }, { t: 1, value: 3 }]).length, 1);
});

test('analyzeTrend: improving, declining, stable, insufficient', () => {
  const up = analyzeTrend(DEMO_CANDLES, { label: 'alpha price' });
  assert.equal(up.direction, 'improving');
  assert.ok(up.deltaPct > 2 && up.slopePerDay > 0);
  assert.match(up.summary, /alpha price/);
  const down = analyzeTrend(DEMO_CANDLES.map((c, i) => ({ ...c, close: 1 - i * 0.01 })));
  assert.equal(down.direction, 'declining');
  const flat = analyzeTrend([{ t: 0, value: 50 }, { t: 864e5, value: 50.4 }]);
  assert.equal(flat.direction, 'stable');
  assert.equal(analyzeTrend([{ t: 0, value: 1 }]).direction, 'insufficient-data');
  assert.equal(analyzeTrend([]).count, 0);
});

test('sparkline points stay in bounds, flat series renderable', () => {
  const pts = sparklinePoints([1, 5, 2, 9], 160, 40).split(' ');
  assert.equal(pts.length, 4);
  for (const p of pts) {
    const [x, y] = p.split(',').map(Number);
    assert.ok(x >= 0 && x <= 160 && y >= 0 && y <= 40);
  }
  assert.ok(sparklinePoints([7, 7, 7]).length > 0);
  assert.equal(sparklinePoints([]), '');
});

test('healthTrend and recordSnapshot dedupe/cap', () => {
  const t = healthTrend(DEMO_HEALTH_SNAPSHOTS);
  assert.equal(t.direction, 'improving');
  assert.equal(t.count, 14);
  let list = recordSnapshot([], { netuid: 1, t: 0, score: 50 });
  list = recordSnapshot(list, { netuid: 1, t: 60e3, score: 50 }); // dup within hour
  assert.equal(list.length, 1);
  list = recordSnapshot(list, { netuid: 1, t: 60e3, score: 55 }); // changed score kept
  assert.equal(list.length, 2);
  for (let i = 0; i < 200; i++) list = recordSnapshot(list, { netuid: 1, t: i * 7200e3, score: i });
  assert.ok(list.length <= 120);
});
