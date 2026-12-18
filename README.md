# TaoTriage — the Bittensor subnet doctor

**2026 Bittensor Global Hackathon · Track 2: Tools & Infrastructure**
(Monitoring/analytics + docs & AI assistants — two of the track's named categories in one tool.)

New Bittensor builders hit the same walls: *Is this subnet healthy enough to
build on? Why is my miner incentive 0? What does vtrust actually mean for my
dividends?* Explorers show tables; nobody explains them. TaoTriage turns live
subnet data into plain-language diagnoses — every finding shows its evidence
and a concrete next action — and answers docs questions with citations.

## Run it (zero dependencies, Node ≥ 20)

```bash
node server.mjs          # http://localhost:8787
node --test              # 24 tests, all offline
node mcp.mjs             # MCP server (stdio) for coding agents
```

Or open `index.html` from any static host (GitHub Pages-ready).

## What it does

1. **Subnet diagnosis** — search by netuid/name. Health score (0–100) from
   integration readiness, first-party surfaces, registry gaps, neuron
   saturation and repo freshness, with the evidence printed next to the score.
   Findings flag missing docs, unverified surfaces, full neuron slots
   (deregistration risk), registry gaps and tempo timing.
2. **Neuron lookup by hotkey/coldkey/UID** — paste a key, get the neuron's
   role, rank among peers, stake percentile and a plain-language diagnosis of
   the classic failures: miner incentive 0 (with no-axon evidence when
   `ip=null`), validator trust below consensus, zero dividends, stale
   validator (>2 tempos without setting weights; miners are *not* falsely
   flagged stale — they don't set weights), bottom-decile deregistration
   exposure, and "how unusual is zero on this subnet?" context. Live via the
   public Taoswap metagraph API; demo data and pasted metagraph JSON work
   fully offline. SS58 shape check catches mistyped addresses.
3. **Docs assistant** — retrieval over a curated, cited knowledge base
   (metagraph, Yuma consensus, dTAO, tempo, keys, registration…). Answers
   always carry their source link; unknown questions say so instead of
   hallucinating. No LLM key required; an LLM can be layered on later with
   the retrieved citations as grounding.
4. **History trends** — 30-day alpha-price sparkline with direction/slope/
   range verdict (Taoswap candles), plus a health-score trend recorded on
   your device across visits (localStorage, deduped, capped). A snapshot
   says "healthy now"; the trend says whether it is getting better.
5. **Health leaderboard** — the 10 healthiest subnets right now, live.
6. **MCP server + agent JSON API** — `node mcp.mjs` exposes
   `diagnose_subnet`, `lookup_neuron`, `subnet_trend`, `ask_docs` to MCP
   clients (Claude Code, Cursor, …), zero-dependency stdio JSON-RPC.
   HTTP: `GET /api/health?netuid=1`,
   `GET /api/neuron?netuid=64&q=<hotkey>`, `GET /api/trend?netuid=64&days=30`,
   `GET /api/ask?q=vtrust`, and offline `POST /api/lookup` / `POST /api/trend`
   for coding assistants and other agents. Shareable deep links:
   `?netuid=64&neuron=3&ask=What+is+vtrust%3F` opens pre-diagnosed.

## Data & honesty

- Live, read-only public data: `api.metagraph.sh` subnet registry
  (finney snapshot, operator surfaces, health probing) and `api.taoswap.org`
  (metagraph rows, alpha-price candles; no API key). No keys, no stake,
  no transactions, nothing to sign.
- Demo mode is synthetic data shaped like the real APIs and is labelled
  "demo" in the UI wherever it appears. Fallback chain, always visible:
  direct live API → same-origin proxy when run via `node server.mjs`
  (registry/neuron/trend stay live where browser egress is blocked) →
  labelled demo data. Never silent. Neuron rank states ties honestly
  (e.g. "#16 of 243, tied with 227 others" at incentive 0).
- Scores are heuristics; the evidence behind every number is shown so a
  builder can disagree intelligently. Not financial advice.
- Built during the hackathon with AI assistance (disclosed per rules).
  No pre-existing project code.

## Roadmap to final (2027-01-12)

- [ ] Checkpoint 2 (by 2026-12-22): this prototype + 2-min walkthrough video
      (script + submission pack: `DEMO_SCRIPT.md`, `CHECKPOINT2_SUBMISSION.md`)
- [x] Neuron lookup by hotkey/coldkey/UID via Taoswap public API (+ offline
      demo/paste modes, peer ranking, deregistration context)
- [x] Per-subnet history sparklines (30d alpha price + recorded health trend)
- [x] MCP server wrapper over the JSON API (`mcp.mjs`, 4 tools)
- [ ] Chinese UI toggle (Federation has a China hub; onboarding friction is real)
- [ ] Alert mode: watch a UID, notify when incentive hits 0 or staleness grows
