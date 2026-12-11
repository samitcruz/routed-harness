# SCENARIO_01 — Warm Session, Cold Bill

**Public half only.** Do not infer a root cause from this file alone.

## Identifier

- **ID:** `SCENARIO_01`
- **Title:** Warm Session, Cold Bill
- **World:** Copperline Agent Platform
- **Config affected:** Best (`copperline/auto`)
- **Primary responders:** Cost analyst → Routing engineer

## Initial symptoms

1. Nightly job `harbor-best-nightly` finishes. Cost dashboard shows **cost per passed task** for Best up **+42%** week-over-week while **pass rate is flat**.
2. Config **A** (pinned Sonnet-class) cost is stable. Config **B** (pinned Haiku-class) remains cheapest absolute but fails more tasks as usual.
3. Dashboard split for Best: **cache-write USD share** jumped; **cache-read share** fell on the same tasks that show higher switch counts.
4. Slack `#agent-cost` alert: `best_cost_per_pass > 1.3 × trailing_7d_median` for window `2026-03-07`.
5. Engineer Alex notes: “Best is switching to Haiku more often on long sessions. `/route` says the engine picked cheaper. Receipts say switch estimate was lower than stay. But the bill for those tasks is worse.”
6. Same afternoon, Cost shipped dashboard build `cost-dash@2.4.1` (changelog: “clarify cache-write panel labels”). Slack already jokes that “Finance broke the graph again.”
7. Anthropic status page shows a brief **elevated error rate** window overlapping the nightly job; no confirmed pricing change notice.

## Environment context

- Pi `@earendil-works/pi-coding-agent@1.8.0` with Routed Harness virtual model selected.
- Model pool includes Anthropic Sonnet-class and Haiku-class; pricing tables loaded from Copperline `models.json` mirroring published Anthropic cache multipliers (see world `PROVIDERS_AND_ECONOMICS.md`).
- Tasks are multi-turn Harbor SWE-rebench trials with large accumulated prefixes (tens of thousands of tokens mid-session).
- Plugin writes decision records under `traces/`; Harbor retains session JSONL under trial logs.

## What the investigating engineer initially knows

- Best routing is enabled; A/B are pins.
- Alert is cost, not accuracy.
- Switch count on Best increased the same night the bill rose.
- Receipts claim several switches were “economically justified.”
- No full provider outage ticket is open (only a short elevated-error blip).
- Policy version on the receipt matches the expected release (`policy.yaml` v0.3.2).
- A dashboard deploy and a provider status blip happened the same day—both are real and tempting to blame.

## Available logs and evidence

Investigators may use:

| Evidence | How to obtain |
|---|---|
| Cost dashboard panels for Best vs A | `cost.copperline.internal` task filters |
| Dashboard deploy changelog | `cost-dash@2.4.1` release notes |
| Decision JSONL for the expensive tasks | `traces/<task_id>.jsonl` |
| Session JSONL (assistant `usage`, physical `provider`/`model`) | Harbor `pi/sessions/` for the trial |
| End-of-task receipts | Best run artifacts |
| `/route` historical dump if attached to receipt | Receipt `recent_decisions` |
| Price sheet snapshot used that night | `models.json` commit hash on the receipt |
| Provider status history | Anthropic status page archive for that window |
| Compaction entries (if any) | Session JSONL `compaction` entries |

### Illustrative public fragments (synthetic incident evidence for this scenario)

These lines are **scenario evidence**, not claims that this exact Harbor run was executed in the trainee repo. Field shapes match Pi `Usage` / Copperline trace conventions.

**Dashboard (Best, task `swe-rebench__acme-42`):**

```text
switches: 3
usd_cached_input: 0.18
usd_cache_write: 1.41   # previously ~0.22 on similar tasks
usd_uncached_input: 0.31
usd_output: 0.55
```

**Decision record excerpt (one switch):**

```json
{
  "ts": "2026-03-07T18:12:04Z",
  "task_id": "swe-rebench__acme-42",
  "engine": "heuristic_v1",
  "engine_candidate": "anthropic/claude-haiku-4-5",
  "policy_rule": "allow_step_down_non_sensitive",
  "prefix_tokens_estimate": 60000,
  "cache_state_assumed": "warm",
  "stay_estimate_usd": 0.031,
  "switch_estimate_usd": 0.022,
  "decision": "switch",
  "dispatched": "anthropic/claude-haiku-4-5",
  "thinking_level": "low"
}
```

**Next assistant message usage (same session, first call after that decision):**

```json
{
  "provider": "anthropic",
  "model": "claude-haiku-4-5",
  "usage": {
    "input": 4200,
    "cacheRead": 800,
    "cacheWrite": 59200,
    "output": 650,
    "cost": { "cacheWrite": 0.074, "cacheRead": 0.00008, "total": 0.089 }
  }
}
```

## Investigation starting point

1. Pick one high-cost Best task with elevated switches (e.g. `swe-rebench__acme-42`).
2. Open its decision records and locate the first switch where `switch_estimate_usd < stay_estimate_usd`.
3. Compare that estimate to the **next** assistant message’s `usage.cacheWrite` / `usage.cacheRead`.
4. Recompute stay vs switch using world price multipliers and the documented warm-prefix assumption.
5. Check whether compaction or an idle gap occurred immediately before the switch (session timeline).

Do not change production policy or disable Best globally until the estimate-vs-bill gap is explained.
