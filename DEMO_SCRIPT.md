# TaoTriage — 2-minute demo video script (Checkpoint 2)

**Target:** 1:55–2:05, one take, screen recording + voiceover (~280 words).
**Setup before recording:** `node server.mjs`, open http://localhost:8787,
window ≥1280px, zoom 110%. Pre-load once so the registry is cached in-page.
Have the demo fallback ready: if any live fetch fails on camera, click
**Demo data** and say so — the fallback is a feature, not a failure.
Do not show any real coldkey mnemonic/seed (none is needed; hotkeys are public).

| Time | On screen (exact clicks) | Voiceover |
|---|---|---|
| 0:00–0:15 | Title + section 1, SN1 already diagnosed | "New Bittensor builders hit the same walls: is this subnet healthy enough to build on, and why is my miner earning zero? Explorers show tables. TaoTriage explains them." |
| 0:15–0:40 | Type `64`, click **Diagnose**. Point at score, evidence line, findings. Scroll to History trend sparkline. | "Paste a subnet, get a health score — but never a bare number. Every point shows its evidence: docs, first-party surfaces, registry gaps, repo freshness. And it's not just a snapshot: here's the 30-day alpha-price trend with direction and slope, plus a health trend recorded across your own visits." |
| 0:40–1:15 | Section 2: netuid `64`, paste any public hotkey (or UID), click **Live lookup**. Then clear query, type `3`, click **Demo data**. | "The question every miner asks: why is my incentive zero? Paste your hotkey — live from the public Taoswap metagraph, no API key. You get your rank among peers and a diagnosis with evidence and a next action. This demo neuron shows the classic case: incentive zero, no axon IP published — validators literally cannot reach it. It even tells you how unusual zero is on this subnet, and warns when you're in the bottom decile, exposed to deregistration." |
| 1:15–1:35 | Section 3: type `What is vtrust?`, click **Ask**. Point at source link. | "The docs assistant answers from a curated knowledge base and always cites its source. If it doesn't know, it says so instead of hallucinating." |
| 1:35–1:55 | Terminal: `node --test` (24 passing). Then browser tab: `/api/neuron?netuid=64&q=3` JSON. | "Zero dependencies, 24 offline tests, a JSON API and an MCP server so coding agents can use the same diagnoses. Read-only throughout: no keys, no stake, nothing to sign." |
| 1:55–2:05 | Back to top of page. | "TaoTriage: the subnet doctor for your first week on Bittensor. Built for Track 2, with AI assistance, disclosed." |

## Local recording already made (2026-12-18)
`taotriage-checkpoint2-demo.mp4` (1:44, 1280×720) — real UI screencast
(live SN64 diagnosis → live neuron UID 3 → demo neuron → docs answer →
JSON API → leaderboard), synthetic voiceover + burned captions.
Usable as-is for upload; re-record voiceover only if dada prefers own voice.

## Recording checklist (only if re-recording)
- [ ] Live registry + Taoswap reachable in a dry run (else record in demo mode and say so)
- [ ] One real public hotkey copied ready to paste (any top validator/miner from Taostats)
- [ ] Notifications off; no personal tabs/bookmarks visible
- [ ] Voiceover at natural pace; if over 2:05, cut the leaderboard (not in script) first
- [ ] Export 1080p MP4; filename `taotriage-checkpoint2-demo.mp4`
- [ ] Thumbnail/first frame: subnet diagnosis with score visible

## If live data fails mid-recording (say this, don't restart)
"Live fetch failed — TaoTriage falls back to clearly-labelled demo data
shaped like the real API, and pasted metagraph JSON works fully offline."
Then click **Demo data**, query `3`, continue from 0:40 line.
