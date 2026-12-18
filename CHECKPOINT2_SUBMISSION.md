# TaoTriage — Checkpoint 2 submission pack

**Event:** 2026 Bittensor Global Hackathon · **Track 2: Tools & Infrastructure**
(monitoring/analytics + docs & AI assistants — two named track categories)
**Checkpoint 2 deadline:** 2026-12-22 (working prototype) · **Final:** ~2027-01-12
**Status:** prototype complete locally; NOT yet registered/submitted/published.
Registration, repo publishing and video upload still need the account holder.

## One-liner (≤50 words)
TaoTriage is the Bittensor subnet doctor: paste a subnet or a hotkey and get
a plain-language diagnosis — health score with evidence, "why is my incentive
0" neuron triage with peer ranking, history trends, and a docs assistant that
cites its sources. Read-only, zero-dependency, agent-ready JSON API.

## Short description (~150 words, for the submission form)
New Bittensor builders hit the same walls: *Is this subnet healthy enough to
build on? Why is my miner incentive 0? What does vtrust mean for my
dividends?* Explorers show tables; nobody explains them.

TaoTriage turns live public data (metagraph.sh registry + Taoswap metagraph
and price history, no API keys) into diagnoses where every finding carries
its evidence and a concrete next action: subnet health scoring, neuron lookup
by hotkey/coldkey/UID with peer rank and deregistration-risk context, 30-day
history trends plus a per-device recorded health trend, a cited docs
assistant that refuses to hallucinate, and a JSON API for coding agents.
Offline demo/paste modes keep it usable when live APIs are unreachable.
Zero dependencies, 24 offline tests, plus an MCP server for coding agents. No keys, no stake, nothing to sign.
Built during the hackathon with AI assistance (disclosed); no pre-existing code.

## What's in the prototype
1. Subnet diagnosis — health 0–100 with printed evidence + findings/actions.
2. Neuron lookup by hotkey/coldkey/UID — live (Taoswap) or offline
   (labelled synthetic demo / pasted metagraph JSON); SS58 shape check,
   peer rank/percentile, bottom-decile deregistration warning,
   zero-incentive context, stale-validator vs miner-correct semantics.
3. History trends — 30d alpha-price sparkline (direction/slope/range) +
   health-score trend recorded across visits (localStorage).
4. Docs assistant — retrieval over curated KB, always cited, honest misses.
5. Health leaderboard (top 10 live), agent JSON API
   (`/api/health`, `/api/neuron`, `/api/trend`, `/api/ask`, offline
   `POST /api/lookup`, `POST /api/trend`) and a zero-dependency MCP server
   (`node mcp.mjs`: diagnose_subnet / lookup_neuron / subnet_trend / ask_docs).
6. Fallback chain direct-live → same-origin server proxy → labelled demo,
   so the judge path stays live even where browser egress is blocked;
   shareable deep links (`?netuid=64&neuron=3&ask=…`).

## Run / verify (judge path, <2 minutes)
```bash
node server.mjs     # http://localhost:8787
node --test         # 24 tests, all offline
```
Try: Diagnose `64` → neuron **Demo data** UID `3` (incentive 0, no axon)
and UID `1` (low-vtrust stale validator) → Ask `What is vtrust?`

## Judging-criteria mapping (relevance 10 · utility 25 · tech 25 · originality 10 · DX 15 · interop 15)
- **Utility:** answers the first-week builder/miner questions directly, with actions.
- **Technical execution:** pure testable core, correct Taoswap field semantics
  (e.g. `last_update` = blocks-since-update; miners not falsely "stale";
  tied ranks stated, e.g. incentive 0 tied with 227 others),
  live→proxy→demo fallback chain, 24 offline tests.
- **DX:** zero deps, one command, static-host/GitHub-Pages ready, honest errors.
- **Interoperability:** JSON API + working MCP server (4 tools) for coding agents; deep links.
- **Originality:** diagnosis-first (answer, not table) vs cost/testing tools.

## Demo video
`taotriage-checkpoint2-demo.mp4` recorded locally 2026-12-18 (1:44,
1280×720, real UI screencast, live SN64 + live neuron, synthetic VO +
captions; script in `DEMO_SCRIPT.md`). Still TODO: upload + paste link
(needs account holder); re-voice only if dada wants own voice.

## Honesty / limitations
- Scores are heuristics; evidence is shown so builders can disagree.
- SS58 check is shape-only (no checksum verification yet).
- Health trend is per-device recorded snapshots, not a hosted time series.
- Demo data is synthetic and labelled; live data is public/read-only.
- Not financial advice. AI-assisted build, disclosed per rules.

## Open questions for organizers (ask before/with submission — do not assume)
1. Checkpoint 1 (proposal, Dec 1–6) was missed: is late entry at
   Checkpoint 2 still eligible for prizes, or showcase-only?
2. Prize payout route for a China-based entrant (on-chain USDC + KYC?).
   (One eligibility email already sent 2026-12-17 — do not duplicate;
   await reply.)

## Pre-submit checklist (by 2026-12-22)
- [x] Prototype verified locally 2026-12-18: 24/24 tests; live /api/health,
      /api/neuron, /api/trend, /api/ask all 200; fallback chain tested
- [x] Fresh screenshots 2026-12-18: `screenshots/1-diagnosis.png` (live SN64),
      `2-neuron-lookup.png` (labelled demo UID 3), `3-docs-answer.png`
- [x] Demo video recorded locally: `taotriage-checkpoint2-demo.mp4` (1:44)
- [ ] Organizer eligibility answers received (above) — or submit noting the risk
- [ ] Publish repo (account holder) + enable GitHub Pages or equivalent live URL
- [ ] Upload video, paste link here: ____
- [ ] Fill form: title, track, one-liner, short description, repo URL, live URL, video URL
- [ ] Verify submitted state actually entered (not draft) and screenshot it
- [ ] No duplicate submission; record submission ID/URL here: ____

## Countdown — what only dada can do (deadline 2026-12-22, exact hour/timezone
## unconfirmed, so treat 2026-12-21 23:59 Asia/Shanghai as the hard deadline)
- **By 12-19:** check inbox for HackQuest eligibility reply (sent 12-17, do
  not duplicate); decide submit-anyway vs wait. Register on HackQuest
  (account/team creation is account-holder only).
- **By 12-20:** publish the repo under GitHub conquerli80 (saved web login
  was rejected 12-16 — dada may need to fix login first) and enable GitHub
  Pages for the live URL; upload `taotriage-checkpoint2-demo.mp4`
  (YouTube/Bilibili) and approve or re-record the synthetic voiceover.
- **By 12-21 evening:** submit the Checkpoint 2 form with repo/live/video
  URLs + screenshots; screenshot the entered (not draft) confirmation.
- **12-22:** buffer only — verify submission state, answer organizer mail.
  Nothing first-time should be left to this day.

## Roadmap to final (~2027-01-12)
- [x] MCP server wrapper over the JSON API (done 2026-12-18, ahead of final)
- [ ] Alert mode: watch a UID, notify on incentive→0 / staleness growth
- [ ] Hosted health-history series (replace per-device snapshots)
- [ ] SS58 checksum verification; Chinese UI toggle
- [ ] Validator weight-divergence view (who you disagree with, by how much)
