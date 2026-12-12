# KNOWN_GAPS.md

Unresolved issues after Phase 1 recon and Phase 2 validation.  
Update as gaps close. Do not delete resolved rows — mark **Resolved** with date and evidence.

| ID | Gap | Status | Impact | Evidence / next step |
|---|---|---|---|---|
| H1 | No Harbor trial with our extension marker | **Resolved** (2026-12-11) | — | Docker up; Harbor `0.28.0` trial `copperline/harbor-marker-smoke`; evidence `experiments/phase2/output/harbor-marker-trial/h1-summary.json` (`routed-harness.phase2.marker` in `pi.txt` / session jsonl) |
| H2 | Harbor Pi 0.28.0 has no `extensions` kwarg | **Resolved** (2026-12-11) | — | Injection via `RoutedPi` upload to `/tmp/harbor-pi-agent/extensions` + `--extension`. Best probe boots `copperline/auto` — `experiments/phase2/output/harbor-best-trial/h2-summary.json`. Full `src/` package staged; runtime deps for production Best still need image bake / K1 |
| C1 | Live stay-vs-switch cache costs not measured | Open | Switch economics may be wrong in RESULTS | Run paired stay/switch calls on Anthropic + OpenAI; compare `cacheRead`/`cacheWrite` |
| C2 | Thinking-level-only change vs prompt cache | Open | May prefer effort change over model switch | Same physical model, change thinking; inspect usage |
| C3 | Compaction → cache reset not live-observed | Open | May miss cheap switch windows | Force compact on long session; inspect next-call usage + route |
| C4 | `minCacheableTokens` / prefix eligibility | Open | Estimates may overstate cacheability | Confirm per provider docs + logs |
| S1 | Subagent child usage in Harbor accounting | Partially closed | Local `appendUsage` wired; Harbor totals unknown | `route_subtask` calls `pi.appendUsage({ kind: "subagent" })` (Phase 6). Verify Harbor trajectory/context totals on a real trial |
| E1 | Hosted engine credentials (Jev/TypeSafe or substitute) | Partially closed | Real classifier optional; substitute ships | `ROUTED_ENGINE=hosted` uses `config/hosted.json` classifier when in registry; else deterministic keyword/complexity **substitute** in `src/engines/hosted.ts` (still must pass `policy.enforce`). Provision TypeSafe/Jev key to enable live classify. |
| K1 | Production API keys for eval pool | Partially closed | Live smoke green; held-out infra-blocked | `.env` + `scripts/use-env.ps1`. Tiers pinned. Never commit secrets. |
| H3 | SWE-rebench agent setup / Pi bake | Partially closed | Bake recipe verified; final wave hit disk/Docker I/O | nvm TLS (F1); Node floor (F3b); disk/I/O (F4). Fix bake Node 22.21.1 + Pi; free disk + restart Docker; re-run `scripts/heldout-run.ps1` |
| V1 | Post-compaction virtual state + `direct` reason | Partially closed | State resume **Verified**; compact+direct path not seen | Extend faux/long session compact probe |

## Closed in Phase 2 (for reference)

| ID | Item | Resolution |
|---|---|---|
| V-route | Virtual `route()` per request | **Verified** with faux (`virtual-model-probe.jsonl`) |
| V-cont | Tool continuation reason | **Verified** |
| V-retry | Error → `reason=retry` + `failed` | **Verified** (`retry-probe.json`) |
| V-state | State across resume | **Verified** |
| V-think | Dispatch thinking level override | **Verified** |
| Ext-load | Extension loads and marks session | **Verified** via SDK `agent_start` marker (not Harbor) |
| Harbor-ver | Harbor package version | **Verified** 0.28.0 |
