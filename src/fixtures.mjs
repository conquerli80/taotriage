// SYNTHETIC demo data — invented neurons/history, shaped exactly like the
// public Taoswap API so the offline demo exercises the real code paths.
// Nothing here is a real hotkey, subnet, or price. The UI labels it "demo".
const hk = seed => ('5' + seed.repeat(12)).slice(0, 48);

export const DEMO_METAGRAPH = {
  subnet: { id: 999, name: 'DemoNet (synthetic)', symbol: 'D', price: 0.05,
    tempo: 360, registration_cost: 0.001, blocks_since_epoch: 120 },
  count: 12,
  neurons: [
    { uid: 0, hotkey: hk('Va1idatorAlpha'), coldkey: hk('Co1dAlpha'), type: 'validator',
      is_validator: true, status: 'ACTIVE', stake: 120000, vtrust: 0.98, consensus: 0,
      dividends: 0.21, incentive: 0, emission: 30, daily_rewards: 40, ip: null, port: null,
      last_update: 40, identity: { name: 'Demo Validator A' } },
    { uid: 1, hotkey: hk('Va1idatorBeta'), coldkey: hk('Co1dBeta'), type: 'validator',
      is_validator: true, status: 'ACTIVE', stake: 40000, vtrust: 0.31, consensus: 0,
      dividends: 0.02, incentive: 0, emission: 3, daily_rewards: 4, ip: null, port: null,
      last_update: 5000, identity: { name: 'Demo Validator B (diverging)' } },
    { uid: 2, hotkey: hk('MinerTop'), coldkey: hk('Co1dMinerTop'), type: 'miner',
      is_validator: false, status: 'ACTIVE', stake: 500, vtrust: 0, consensus: 0.3,
      dividends: 0, incentive: 0.3, emission: 45, daily_rewards: 60, ip: '203.0.113.10', port: 8091,
      last_update: 900000, identity: null },
    { uid: 3, hotkey: hk('MinerZeroNoAxon'), coldkey: hk('Co1dMinerZero'), type: 'miner',
      is_validator: false, status: 'ACTIVE', stake: 10, vtrust: 0, consensus: 0,
      dividends: 0, incentive: 0, emission: 0, daily_rewards: 0, ip: null, port: null,
      last_update: 2000000, identity: null },
    { uid: 4, hotkey: hk('MinerMid'), coldkey: hk('Co1dMinerMid'), type: 'miner',
      is_validator: false, status: 'ACTIVE', stake: 100, vtrust: 0, consensus: 0.08,
      dividends: 0, incentive: 0.08, emission: 12, daily_rewards: 16, ip: '203.0.113.14', port: 8091,
      last_update: 800000, identity: null },
    { uid: 5, hotkey: hk('MinerNew'), coldkey: hk('Co1dMinerNew'), type: 'miner',
      is_validator: false, status: 'IMMUNE', stake: 5, vtrust: 0, consensus: 0.001,
      dividends: 0, incentive: 0.001, emission: 0.1, daily_rewards: 0.2, ip: '203.0.113.15', port: 8091,
      last_update: 100, identity: null },
    ...[0.12, 0.1, 0.06, 0.04, 0.02, 0.005].map((incentive, i) => ({
      uid: 6 + i, hotkey: hk(`MinerPeer${'ABCDEFGH'[i]}`), coldkey: hk(`Co1dPeer${'ABCDEFGH'[i]}`),
      type: 'miner', is_validator: false, status: 'ACTIVE', stake: 50 + i * 10, vtrust: 0,
      consensus: incentive, dividends: 0, incentive, emission: incentive * 150,
      daily_rewards: incentive * 200, ip: `203.0.113.${20 + i}`, port: 8091,
      last_update: 700000, identity: null })),
  ],
};

/** 30 synthetic daily candles (Taoswap /subnet-price-history/ shape). */
export const DEMO_CANDLES = Array.from({ length: 30 }, (_, i) => {
  const close = +(0.04 + i * 0.0008 + Math.sin(i / 4) * 0.002).toFixed(5);
  return { time: 1792627200 + i * 86400, open: close, high: close * 1.03,
    low: close * 0.97, close, volume: 100 + i * 3 };
});

/** Synthetic recorded health snapshots, one per day for 14 days. */
export const DEMO_HEALTH_SNAPSHOTS = Array.from({ length: 14 }, (_, i) => ({
  netuid: 999, t: Date.UTC(2026, 11, 1) + i * 864e5,
  score: Math.round(58 + i * 1.6 + Math.sin(i / 3) * 3),
}));

/** Synthetic registry rows (metagraph.sh shape) so subnet diagnosis and the
 *  leaderboard still work, clearly labelled, when the live registry is
 *  unreachable from the judge's browser (offline / CORS / region). */
export const DEMO_SUBNETS = [
  { netuid: 999, name: 'DemoNet (synthetic)', description: 'Demo subnet shown because the live registry was unreachable. Not a real subnet.',
    integration_readiness: 82, official_surface_count: 3, gap_count: 1, participant_count: 256,
    docs_url: 'https://docs.learnbittensor.org', source_repo: null, first_party: true, tempo: 360,
    github_last_push_at: new Date(Date.now() - 6 * 864e5).toISOString() },
  { netuid: 998, name: 'FragileDemo (synthetic)', description: 'Demo subnet with missing docs and registry gaps.',
    integration_readiness: 35, official_surface_count: 0, gap_count: 4, participant_count: 61,
    docs_url: null, source_repo: null, first_party: false, tempo: 100,
    github_last_push_at: new Date(Date.now() - 140 * 864e5).toISOString() },
  { netuid: 997, name: 'QuietDemo (synthetic)', description: 'Demo subnet, small but documented.',
    integration_readiness: 64, official_surface_count: 2, gap_count: 0, participant_count: 90,
    docs_url: 'https://docs.learnbittensor.org', source_repo: null, first_party: true, tempo: 360,
    github_last_push_at: new Date(Date.now() - 20 * 864e5).toISOString() },
];
