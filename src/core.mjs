// TaoTriage core diagnostics — pure, testable, zero-dependency.
// Inputs are plain objects shaped like the public metagraph.sh / taoswap APIs.
// Every diagnosis carries evidence + a next action, never a bare score.

export const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
export const num = (v, d = null) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Health score for a subnet from registry + economics fields. */
export function subnetHealth(s = {}) {
  const parts = [];
  const readiness = num(s.integration_readiness);
  if (readiness !== null) parts.push({ k: 'integration_readiness', w: 30, v: readiness, why: `integration readiness ${readiness}/100` });
  const surfaces = num(s.official_surface_count, 0);
  parts.push({ k: 'official_surfaces', w: 20, v: clamp(surfaces * 25), why: `${surfaces} first-party surface(s) (docs/API/site)` });
  const gaps = num(s.gap_count, 0);
  parts.push({ k: 'gaps', w: 15, v: clamp(100 - gaps * 25), why: `${gaps} known registry gap(s)` });
  const participants = num(s.participant_count, 0);
  parts.push({ k: 'participants', w: 15, v: clamp((participants / 256) * 100), why: `${participants} registered neurons` });
  const lastPush = s.github_last_push_at ? Date.parse(s.github_last_push_at) : null;
  if (lastPush) {
    const days = (Date.now() - lastPush) / 864e5;
    parts.push({ k: 'repo_freshness', w: 20, v: clamp(100 - days * 2), why: `repo last pushed ${days.toFixed(0)}d ago` });
  }
  const wsum = parts.reduce((a, p) => a + p.w, 0);
  const score = Math.round(parts.reduce((a, p) => a + p.v * p.w, 0) / wsum);
  const grade = score >= 80 ? 'healthy' : score >= 60 ? 'usable-with-caution' : score >= 40 ? 'fragile' : 'avoid-for-now';
  return { score, grade, evidence: parts.map(p => p.why) };
}

/** Plain-language findings for a subnet. Each: severity, title, evidence, action. */
export function diagnoseSubnet(s = {}) {
  const out = [];
  const add = (severity, title, evidence, action) => out.push({ severity, title, evidence, action });
  if (!s.docs_url) add('warn', 'No official docs surface', 'docs_url is empty in the registry', 'Read the source repo README and ask in the subnet Discord before integrating.');
  if (!s.first_party) add('warn', 'No first-party surface verified', 'first_party=false; links are registry-observed', 'Verify endpoints against the subnet owner identity on-chain before sending traffic or stake.');
  if ((s.official_surface_count ?? 0) === 0) add('bad', 'Nothing callable yet', 'official_surface_count=0', 'Treat as research-only; there is no operator-published API to build on.');
  if ((s.participant_count ?? 0) >= 256) add('info', 'Neuron slots are full', `${s.participant_count} participants`, 'New miner registration must out-compete the lowest-incentive UID; budget for deregistration risk.');
  if ((s.gap_count ?? 0) >= 3) add('warn', 'Registry gaps', `${s.gap_count} gaps (missing docs/API/health)`, 'Expect integration friction; pin versions and add fallbacks.');
  const tempo = num(s.tempo);
  if (tempo) add('info', 'Emission tempo', `tempo=${tempo} blocks (~${(tempo * 12 / 60).toFixed(0)} min per epoch at 12s blocks)`, 'Weights/incentive only refresh once per tempo — do not debug faster than the epoch.');
  if (!out.length) add('good', 'No structural red flags', 'docs, surfaces and participants present', 'Proceed to a testnet / read-only integration first.');
  return out;
}

/** Diagnose one neuron row (metagraph-shaped, raw or normalized).
 *  Explains the classic "why 0?" cases.
 *  NOTE on staleness: Taoswap's `last_update` is blocks *since* the neuron
 *  last set weights, NOT a block number; `last_update_block` is the block.
 *  Older metagraph shapes carry a block number in `last_update`, so both
 *  readings are supported and the unambiguous fields win. */
export function diagnoseNeuron(n = {}, subnet = {}) {
  const out = [];
  const add = (severity, title, evidence, action) => out.push({ severity, title, evidence, action });
  const incentive = num(n.incentive, num(n.I, 0));
  const trust = num(n.trust, num(n.T, null));
  const vtrust = num(n.vtrust, num(n.validator_trust, num(n.VT, null)));
  const dividends = num(n.dividends, num(n.D, null));
  const stake = num(n.stake, num(n.S, 0));
  const tempo = num(subnet.tempo, 360) || 360;
  const isValidator = Boolean(n.isValidator ?? n.is_validator ?? n.validator_permit ?? n.validatorPermit ?? n.type === 'validator');
  const blocksSince = num(n.blocksSinceUpdate, null)
    ?? (num(n.updated_at_block, null) !== null && num(n.last_update_block, null) !== null
      ? n.updated_at_block - n.last_update_block : null)
    ?? (('ip' in n || 'type' in n || 'is_validator' in n) ? num(n.last_update, null) : null)
    ?? (num(subnet.block, null) !== null && num(n.last_update, null) !== null
      ? subnet.block - n.last_update : null);
  const noAxon = ('ip' in n && !n.ip) || n.axon === null;

  if (incentive === 0 && !isValidator)
    add('bad', 'Miner incentive is 0',
      noAxon ? 'incentive=0 and no axon IP published (ip=null)' : 'incentive=0 in current metagraph',
      noAxon
        ? 'Validators cannot reach you: start the miner, confirm the axon is serving and the published IP/port is reachable from outside your network, then wait one full tempo.'
        : 'Validators are not rewarding your responses: check axon reachability, synapse version match with the subnet repo, and whether you are serving the current protocol.');
  if (isValidator && vtrust !== null && vtrust < 0.5)
    add('warn', 'Validator trust below consensus', `vtrust=${vtrust.toFixed(3)}`, 'Your weights diverge from Yuma consensus; dividends will lag. Compare your weight vector against high-vtrust validators before changing scoring.');
  if (isValidator && dividends === 0 && stake > 0)
    add('warn', 'Validator dividends are 0', `dividends=0 stake=${stake}`, 'Staked but earning no dividends usually means weights are not being set or vtrust is too low to share. Confirm the validator is setting weights every tempo.');
  if (trust !== null && trust < 0.3 && incentive > 0)
    add('warn', 'Low trust, non-zero incentive', `trust=${trust.toFixed(3)} incentive=${incentive}`, 'A minority of stake trusts you; one validator dropping you can zero your emissions. Diversify by fixing the top validator complaint first.');
  if (blocksSince !== null && blocksSince > tempo * 2 && isValidator)
    add('bad', 'Stale validator', `last weight update ${blocksSince} blocks ago (>2 tempos of ${tempo})`, 'Your validator has not set weights recently — likely offline. Restart it and confirm weights land on-chain before the next tempo ends.');
  else if (blocksSince !== null && blocksSince > tempo * 20 && !isValidator && incentive === 0)
    add('warn', 'Long-unupdated miner', `last_update ${blocksSince} blocks ago`, 'Miners do not set weights, so this alone is not fatal — but combined with incentive=0 it suggests the neuron may be offline or abandoned. Confirm the process is running.');
  if (stake === 0 && isValidator)
    add('warn', 'Validator permit with no stake', 'stake=0', 'You will earn negligible dividends and may lose the permit to a staked UID.');
  if (n.status === 'IMMUNE')
    add('info', 'Inside immunity period', 'status=IMMUNE', 'New registrations are protected from deregistration for a while; use the window to get incentive above the subnet bottom before immunity expires.');
  if (!out.length) add('good', 'No neuron-level red flags', `incentive=${incentive} vtrust=${vtrust ?? 'n/a'} trust=${trust ?? 'n/a'}`, 'Keep monitoring per-tempo; set an alert on incentive dropping to 0.');
  return out;
}

/** TF-IDF-ish retrieval over the curated knowledge base. Returns cited answers. */
export function searchKnowledge(query, kb, limit = 3) {
  const terms = [...new Set(String(query).toLowerCase().match(/[a-z0-9_]+/g) || [])]
    .filter(t => t.length > 2);
  if (!terms.length) return [];
  const scored = kb.map(doc => {
    const hay = `${doc.title} ${doc.body} ${(doc.tags || []).join(' ')}`.toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (doc.title.toLowerCase().includes(t)) score += 3;
      if ((doc.tags || []).some(tag => tag.toLowerCase() === t)) score += 2;
      score += Math.min(3, hay.split(t).length - 1);
    }
    return { ...doc, score };
  }).filter(d => d.score > 0).sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

/** Route a free-text question to data intent + knowledge. */
export function routeQuestion(q = '') {
  const raw = String(q);
  const s = raw.toLowerCase();
  const netuid = (s.match(/(?:sn|subnet|netuid)\s*[-#]?\s*(\d{1,3})/) || [])[1];
  const address = (raw.match(/\b5[1-9A-HJ-NP-Za-km-z]{46,47}\b/) || [])[0];
  if (address) return { intent: 'lookup-neuron', netuid: netuid ? +netuid : null, query: address };
  if (netuid && /\b(trend|history|historical|over time|last \d+ days|30d|7d)\b/.test(s))
    return { intent: 'subnet-trend', netuid: +netuid };
  if (/\b(why|zero|0 incentive|not earning|deregister)/.test(s)) return { intent: 'diagnose-neuron', netuid: netuid ? +netuid : null };
  if (netuid && /\b(healthy|health|call|api|integrate|use|safe)/.test(s)) return { intent: 'diagnose-subnet', netuid: +netuid };
  if (/\b(which|find|recommend|best subnet)/.test(s)) return { intent: 'discover', netuid: null };
  return { intent: 'knowledge', netuid: netuid ? +netuid : null };
}

// ---------------------------------------------------------------------------
// Neuron lookup by hotkey / coldkey / UID (Taoswap metagraph shape + legacy)
// ---------------------------------------------------------------------------

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]+$/;

/** Shape check for a Bittensor SS58 address (prefix 42 => starts with "5",
 *  48 base58 chars). This is a typo/shape check, not a checksum proof. */
export function validateSS58(address) {
  const a = String(address ?? '').trim();
  if (!a) return { valid: false, reason: 'empty address' };
  if (!BASE58.test(a)) return { valid: false, reason: 'contains non-base58 characters (0, O, I and l never appear in SS58)' };
  if (a.length !== 48) return { valid: false, reason: `expected 48 characters, got ${a.length}` };
  if (!a.startsWith('5')) return { valid: false, reason: 'Bittensor SS58 addresses (prefix 42) start with 5' };
  return { valid: true, reason: 'well-formed Bittensor SS58 address (shape check only, checksum not verified)' };
}
export const isSS58Address = a => validateSS58(a).valid;

const numLike = v => (typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v) ? +v : num(v, null));

/** Normalize a neuron row from Taoswap / legacy metagraph shapes. */
export function normalizeNeuron(n = {}) {
  const blocksSinceUpdate = num(n.blocksSinceUpdate, null)
    ?? (num(n.updated_at_block, null) !== null && num(n.last_update_block, null) !== null
      ? n.updated_at_block - n.last_update_block : null)
    ?? (('ip' in n || 'type' in n || 'is_validator' in n) ? num(n.last_update, null) : null);
  return {
    uid: numLike(n.uid ?? n.UID),
    hotkey: n.hotkey ?? n.hotkey_ss58 ?? null,
    coldkey: n.coldkey ?? n.coldkey_ss58 ?? null,
    type: n.type ?? (n.is_validator || n.validator_permit ? 'validator' : 'miner'),
    isValidator: Boolean(n.isValidator ?? n.is_validator ?? n.validator_permit ?? n.validatorPermit ?? n.type === 'validator'),
    isOwner: Boolean(n.isOwner ?? n.is_owner),
    status: n.status ?? null,
    identityName: n.identity?.name ?? n.identityName ?? null,
    stake: numLike(n.stake ?? n.S),
    incentive: numLike(n.incentive ?? n.I),
    dividends: numLike(n.dividends ?? n.D),
    consensus: numLike(n.consensus ?? n.C),
    trust: numLike(n.trust ?? n.T),
    vtrust: numLike(n.vtrust ?? n.validator_trust ?? n.VT),
    emission: numLike(n.emission ?? n.E),
    dailyRewards: numLike(n.daily_rewards ?? n.dailyRewards),
    ip: n.ip ?? null,
    port: numLike(n.port),
    blocksSinceUpdate,
    delegateTake: numLike(n.delegate_take ?? n.delegateTake),
  };
}

/** Pull neuron rows out of the payload shapes public APIs actually return. */
export function extractNeuronRows(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const key of ['neurons', 'results', 'data']) {
    if (Array.isArray(payload[key])) return payload[key];
    if (payload[key] && Array.isArray(payload[key].neurons)) return payload[key].neurons;
  }
  return [];
}

/** Subnet summary carried alongside a metagraph payload, if present. */
export function extractSubnetMeta(payload) {
  const s = payload?.subnet ?? payload?.data?.subnet ?? null;
  if (!s) return null;
  return {
    netuid: numLike(s.id ?? s.netuid), name: s.name ?? null, symbol: s.symbol ?? null,
    price: numLike(s.price), tempo: numLike(s.tempo),
    registrationCost: numLike(s.registration_cost),
    blocksSinceEpoch: numLike(s.blocks_since_epoch),
  };
}

/** Find neurons by exact hotkey/coldkey, UID, address prefix, or identity. */
export function findNeurons(rows, query) {
  const neurons = extractNeuronRows(rows).map(normalizeNeuron);
  const q = String(query ?? '').trim();
  if (!q) return [];
  if (/^\d{1,5}$/.test(q)) return neurons.filter(n => n.uid === +q);
  const exact = neurons.filter(n => n.hotkey === q || n.coldkey === q);
  if (exact.length) return exact;
  if (q.length >= 6) {
    const prefix = neurons.filter(n => n.hotkey?.startsWith(q) || n.coldkey?.startsWith(q));
    if (prefix.length) return prefix;
  }
  const lower = q.toLowerCase();
  return neurons.filter(n => n.identityName?.toLowerCase().includes(lower));
}

const median = xs => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const percentileOf = (xs, v) => (xs.length && v !== null
  ? Math.round(100 * xs.filter(x => x < v).length / xs.length) : null);

/** Where this neuron stands among its peers — the context a raw row lacks. */
export function neuronContext(rows, neuron) {
  const neurons = extractNeuronRows(rows).map(normalizeNeuron);
  const miners = neurons.filter(n => !n.isValidator);
  const validators = neurons.filter(n => n.isValidator);
  const peers = neuron.isValidator ? validators : miners;
  const metric = neuron.isValidator ? 'dividends' : 'incentive';
  const peerValues = peers.map(n => n[metric]).filter(v => v !== null);
  const sorted = [...peerValues].sort((a, b) => b - a);
  const value = neuron[metric];
  const rank = value === null ? null : sorted.findIndex(v => v === value) + 1 || null;
  // Ties are the norm at incentive=0: rank alone ("#16 of 243") would flatter
  // a neuron tied-last with 200 others, so always carry the tie size.
  const tiedCount = value === null ? 0 : peerValues.filter(v => v === value).length;
  const incentives = miners.map(n => n.incentive).filter(v => v !== null);
  return {
    totalNeurons: neurons.length, minerCount: miners.length, validatorCount: validators.length,
    peerCount: peers.length, metric, rank, tiedCount,
    percentile: percentileOf(peerValues, value),
    medianPeerValue: median(peerValues),
    stakePercentile: percentileOf(neurons.map(n => n.stake).filter(v => v !== null), neuron.stake),
    zeroIncentiveShare: incentives.length
      ? Math.round(100 * incentives.filter(v => v === 0).length / incentives.length) : null,
    bottomDecile: value !== null && peerValues.length >= 10
      ? percentileOf(peerValues, value) <= 10 : false,
  };
}

/** Full lookup: find + contextualize + diagnose one neuron. Pure/offline. */
export function lookupNeuron(payloadOrRows, query, subnet = {}) {
  const rows = extractNeuronRows(payloadOrRows);
  const meta = extractSubnetMeta(payloadOrRows);
  const effectiveSubnet = { tempo: meta?.tempo ?? subnet.tempo, block: subnet.block,
    participant_count: subnet.participant_count ?? rows.length };
  const q = String(query ?? '').trim();
  const addressCheck = q.length >= 20 ? validateSS58(q) : null;
  const matches = findNeurons(rows, q);
  if (!matches.length) {
    return { query: q, found: false, ambiguous: false, matchCount: 0, subnet: meta,
      addressCheck,
      summary: rows.length
        ? `No neuron in this subnet matches “${q}”. Check the netuid — a hotkey registered on another subnet will not appear here — and that you pasted the hotkey, not the coldkey.`
        : 'No neuron rows loaded yet. Fetch the live metagraph, paste metagraph JSON, or load the demo data.',
      findings: [] };
  }
  const neuron = matches[0];
  const context = neuronContext(rows, neuron);
  const findings = diagnoseNeuron(neuron, effectiveSubnet);
  if (context.bottomDecile && !neuron.isValidator)
    findings.push({ severity: 'warn', title: 'Bottom decile by incentive — deregistration exposure',
      evidence: `${context.metric}=${neuron[context.metric]} is at percentile ${context.percentile} of ${context.peerCount} miners`
        + (context.tiedCount > 1 ? ` (tied with ${context.tiedCount - 1} others at the same value)` : ` (rank #${context.rank})`)
        + `, median ${context.medianPeerValue}`,
      action: 'When the subnet is full, new registrations replace the lowest-incentive UID. Raise incentive above the bottom decile or accept that this slot can be taken.' });
  if (context.zeroIncentiveShare !== null && neuron.incentive === 0 && !neuron.isValidator)
    findings.push({ severity: 'info', title: 'How unusual is zero here?',
      evidence: `${context.zeroIncentiveShare}% of miners on this subnet also have incentive=0`,
      action: context.zeroIncentiveShare >= 50
        ? 'Zero is the norm on this subnet right now — scoring may be winner-take-most. Compare against the median before assuming your setup is broken.'
        : 'Most miners here earn something, so zero points at your neuron (reachability/version) rather than subnet-wide scoring.' });
  const role = neuron.isOwner ? 'subnet owner' : neuron.isValidator ? 'validator' : 'miner';
  const summary = `UID ${neuron.uid} is a ${role} on ${meta?.name ? `SN${meta.netuid} ${meta.name}` : 'this subnet'}: `
    + `incentive ${neuron.incentive ?? 'n/a'}, dividends ${neuron.dividends ?? 'n/a'}, `
    + `vtrust ${neuron.vtrust ?? 'n/a'}, stake ${neuron.stake ?? 'n/a'}`
    + (context.rank ? `, ranking #${context.rank} of ${context.peerCount} ${neuron.isValidator ? 'validators' : 'miners'} by ${context.metric}`
      + (context.tiedCount > 1 ? ` (tied with ${context.tiedCount - 1} others)` : '') : '')
    + '.';
  return { query: q, found: true, ambiguous: matches.length > 1, matchCount: matches.length,
    matches: matches.map(m => ({ uid: m.uid, hotkey: m.hotkey, type: m.type })),
    subnet: meta, addressCheck, neuron, context, findings, summary };
}

// ---------------------------------------------------------------------------
// History trends (price candles, health snapshots, any timestamped series)
// ---------------------------------------------------------------------------

/** Normalize candles / snapshots / bare numbers into sorted {t, value}. */
export function normalizeSeries(points, valueKey = null) {
  if (!Array.isArray(points)) return [];
  const out = [];
  points.forEach((p, i) => {
    if (typeof p === 'number' && Number.isFinite(p)) { out.push({ t: i, value: p }); return; }
    if (!p || typeof p !== 'object') return;
    const rawT = p.t ?? p.time ?? p.timestamp ?? p.ts ?? p.date;
    let t = typeof rawT === 'string' ? Date.parse(rawT) : numLike(rawT);
    if (t !== null && t < 1e11 && t > 1e9) t *= 1000; // unix seconds -> ms
    const value = numLike(valueKey ? p[valueKey]
      : p.value ?? p.close ?? p.score ?? p.health ?? p.price ?? p.incentive);
    if (t !== null && value !== null) out.push({ t, value });
  });
  const byT = new Map(out.map(p => [p.t, p]));
  return [...byT.values()].sort((a, b) => a.t - b.t);
}

/** SVG polyline points for a sparkline. Flat/single series stay renderable. */
export function sparklinePoints(values, width = 160, height = 40, pad = 3) {
  const vs = values.filter(v => typeof v === 'number' && Number.isFinite(v));
  if (!vs.length) return '';
  if (vs.length === 1) return `${pad},${height / 2} ${width - pad},${height / 2}`;
  const min = Math.min(...vs), max = Math.max(...vs), span = max - min || 1;
  return vs.map((v, i) => {
    const x = pad + (width - pad * 2) * i / (vs.length - 1);
    const y = height - pad - (height - pad * 2) * (v - min) / span;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

/** Trend verdict for a timestamped series: direction, slope, volatility. */
export function analyzeTrend(points, { valueKey = null, label = 'value', flatPct = 2 } = {}) {
  const series = normalizeSeries(points, valueKey);
  // Bare numbers carry no cadence: report per-point, never invent "/day".
  const untimestamped = Array.isArray(points) && points.length > 0
    && points.every(p => typeof p === 'number');
  if (series.length < 2) {
    return { count: series.length, direction: 'insufficient-data', series,
      summary: `Not enough history yet for a ${label} trend (need at least 2 points, have ${series.length}).`,
      sparkline: sparklinePoints(series.map(p => p.value)) };
  }
  const first = series[0], last = series[series.length - 1];
  const values = series.map(p => p.value);
  const delta = last.value - first.value;
  const deltaPct = first.value !== 0 ? 100 * delta / Math.abs(first.value) : null;
  const days = untimestamped ? null : Math.max((last.t - first.t) / 864e5, 1 / 24);
  // Least-squares slope per day (per point for untimestamped input).
  const xs = series.map(p => untimestamped ? p.t - first.t : (p.t - first.t) / 864e5);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = values.reduce((a, b) => a + b, 0) / values.length;
  const denom = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const slopePerDay = denom ? xs.reduce((a, x, i) => a + (x - mx) * (values[i] - my), 0) / denom : 0;
  const diffs = values.slice(1).map((v, i) => v - values[i]);
  const meanDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const volatility = Math.sqrt(diffs.reduce((a, d) => a + (d - meanDiff) ** 2, 0) / diffs.length);
  const direction = deltaPct === null
    ? (delta > 0 ? 'improving' : delta < 0 ? 'declining' : 'stable')
    : deltaPct > flatPct ? 'improving' : deltaPct < -flatPct ? 'declining' : 'stable';
  const arrow = direction === 'improving' ? '↗' : direction === 'declining' ? '↘' : '→';
  return {
    count: series.length, series, first: first.value, last: last.value,
    min: Math.min(...values), max: Math.max(...values),
    delta, deltaPct, days, slopePerDay: untimestamped ? null : slopePerDay,
    slopePerPoint: untimestamped ? slopePerDay : null, volatility, direction,
    sparkline: sparklinePoints(values),
    summary: `${label} ${arrow} ${direction}: ${first.value} → ${last.value} over `
      + (untimestamped ? `${series.length} points (no timestamps given)` : `${days.toFixed(days < 2 ? 1 : 0)}d`)
      + (deltaPct !== null ? ` (${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(1)}%)` : '')
      + `, slope ${slopePerDay >= 0 ? '+' : ''}${slopePerDay.toPrecision(2)}/${untimestamped ? 'point' : 'day'}, range ${Math.min(...values)}–${Math.max(...values)}.`,
  };
}

/** Health-score trend from recorded subnet snapshots (localStorage-friendly). */
export function healthTrend(snapshots) {
  const points = (Array.isArray(snapshots) ? snapshots : []).map(s => ({
    t: s.t ?? s.ts ?? s.timestamp,
    value: numLike(s.score) ?? subnetHealth(s.subnet ?? s).score,
  }));
  return analyzeTrend(points, { label: 'health score', flatPct: 3 });
}

/** Append a snapshot, skipping near-duplicates and capping history length. */
export function recordSnapshot(list, snapshot, { max = 120, minGapMs = 3600e3 } = {}) {
  const next = Array.isArray(list) ? [...list] : [];
  const last = next[next.length - 1];
  if (last && last.netuid === snapshot.netuid
      && snapshot.t - last.t < minGapMs && last.score === snapshot.score) return next;
  next.push(snapshot);
  return next.slice(-max);
}
