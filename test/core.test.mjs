import { test } from 'node:test';
import assert from 'node:assert/strict';
import { subnetHealth, diagnoseSubnet, diagnoseNeuron, searchKnowledge, routeQuestion } from '../src/core.mjs';
import { KB } from '../src/knowledge.mjs';

const healthy = { netuid: 1, name: 'Apex', integration_readiness: 96, official_surface_count: 3,
  gap_count: 1, participant_count: 256, docs_url: 'https://docs.example', first_party: true,
  tempo: 99, github_last_push_at: new Date().toISOString() };

test('healthy subnet scores high with evidence', () => {
  const h = subnetHealth(healthy);
  assert.ok(h.score >= 80, h.score);
  assert.equal(h.grade, 'healthy');
  assert.ok(h.evidence.length >= 4);
});
test('empty subnet is avoid-for-now, never crashes', () => {
  const h = subnetHealth({});
  assert.ok(h.score < 40);
  assert.ok(diagnoseSubnet({}).some(f => f.severity === 'bad'));
});
test('full subnet warns about deregistration competition', () => {
  assert.ok(diagnoseSubnet(healthy).some(f => /full/i.test(f.title)));
});
test('miner incentive 0 gets actionable diagnosis', () => {
  const f = diagnoseNeuron({ incentive: 0 }, {});
  assert.ok(f.some(x => x.severity === 'bad' && /axon/i.test(x.action)));
});
test('low vtrust validator diagnosed', () => {
  assert.ok(diagnoseNeuron({ incentive: 0.1, validator_permit: true, validator_trust: 0.2, stake: 10 }, {})
    .some(x => /trust/i.test(x.title)));
});
test('stale validator flagged by tempo math; miner not falsely stale', () => {
  assert.ok(diagnoseNeuron({ incentive: 0, validator_permit: true, stake: 10, last_update: 100 },
    { block: 100 + 360 * 3, tempo: 360 }).some(x => /stale/i.test(x.title)));
  // Miners do not set weights, so an old last_update alone is not staleness.
  assert.ok(!diagnoseNeuron({ incentive: 0.1, type: 'miner', ip: '203.0.113.1', last_update: 900000 },
    { tempo: 360 }).some(x => /stale/i.test(x.title)));
});
test('knowledge search is cited and relevant', () => {
  const hits = searchKnowledge('why is my miner incentive zero', KB);
  assert.ok(hits.length && hits[0].source.startsWith('https://'));
  assert.ok(/incentive/i.test(hits[0].title + hits[0].body));
});
test('router extracts netuid and intent', () => {
  assert.deepEqual(routeQuestion('is SN64 healthy to integrate?'), { intent: 'diagnose-subnet', netuid: 64 });
  assert.equal(routeQuestion('why 0 incentive').intent, 'diagnose-neuron');
});
