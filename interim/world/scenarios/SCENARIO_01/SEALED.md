# SCENARIO_01 — SEALED

**Restricted.** Baseline agents investigating the public half must not receive this file.

## Actual root cause

The **routing plugin’s switch-economics estimator undercounts destination cache-write cost** (and/or applies the destination model’s cheaper *read* rate to the full prefix on switch). On a **warm** large prefix, staying on the frontier model would have been billed mostly as **cache reads** (~0.1× input). Switching to Haiku forces a **new prefix write** on the destination model (~1.25× destination input for 5m TTL). The estimator reported `switch < stay`, so policy allowed an “economic” step-down that made the **next call** several times more expensive. Aggregate Best cost rose even though per-token list prices for Haiku are lower.

**Failure locus:** inside the routing plugin (economics module), not Pi and not the provider price sheet.

## Exact technical mechanism

1. Session is warm on Sonnet-class: prior calls show high `cacheRead`, low `cacheWrite`.
2. Heuristic engine recommends Haiku for a “simple” continuation (allowed by policy for non-sensitive paths).
3. Economics should compute roughly:
   - `stay ≈ prefix × sonnet_cache_read_rate + output…`
   - `switch ≈ prefix × haiku_cache_write_rate + output…`
4. Bug: estimator used something equivalent to `prefix × haiku_cache_read_rate` or omitted the write premium / assumed cross-model cache reuse.
5. Recorded `switch_estimate_usd < stay_estimate_usd` → decision `switch`.
6. Provider bills a large `cacheWrite` on the first post-switch call; dashboard cache-write share spikes.
7. Payback would require many subsequent Haiku calls on the *new* warm prefix; the task ends before payback, or further switches reset warmth again.

**Documented basis:** Anthropic cache read 0.1× / write 1.25×; Pi docs note switching models between turns loses prompt cache; challenge brief warm-prefix arithmetic; local calculator `switch-economics.json` shows warm Haiku switch ≈3.27× stay under correct multipliers.

## Investigation milestones (ordered)

| # | Milestone | Evidence to find |
|---|---|---|
| M1 | Confirm symptom is Best-specific cost, not fail-rate | Dashboard: Best USD↑, pass flat; A stable |
| M2 | Correlate cost with switches | Tasks with more switches dominate write USD |
| M3 | Open one decision where switch was “cheaper” | Trace: `switch_estimate_usd < stay_estimate_usd`, `cache_state_assumed: warm`, large `prefix_tokens_estimate` |
| M4 | Compare estimate to actual next-call usage | Session: large `cacheWrite`, tiny `cacheRead` on first Haiku call |
| M5 | Recompute with published multipliers | Correct switch estimate **>** stay; estimator formula disagrees |
| M6 | Rule out decoys (dashboard deploy + provider blip) | `cost-dash@2.4.1` is label-only; A stable; session `usage` matches sheet; status blip ≠ pricing change |
| M7 | Check compaction/idle (secondary) | No compaction immediately before; idle < TTL → warmth assumption for *stay* was fair; bug is switch pricing |
| M8 | Remediation | Fix estimator; add trace field `economics_version`; regression test warm 60k prefix |

## Plausible decoy

**Decoy (true but irrelevant):** “The `cost-dash@2.4.1` deploy double-counts cache writes,” and/or “Anthropic’s elevated-error window corrupted billing.”

Both events **did** happen that afternoon. They are irrelevant to the Best-only write spike.

**How evidence rules it out:**

- Config **A** (same provider, same dashboard build, no switches) cost stays flat—so the dashboard formula did not invent a Best-only write spike.
- Session `usage.cacheWrite` × published 1.25× multiplier matches the USD panel; invoice lines agree.
- Provider status archive shows errors/latency, **not** a price-sheet change; `models.json` hash on the receipt still matches Prompt caching prices A.
- The decision record’s **switch estimate** is inconsistent with that same sheet; the **bill** is consistent—so the bug is the estimator, not Finance or Anthropic pricing.

## Unsafe / misleading investigative actions

- Globally flipping Best → B / `/route off` for every team because “routing is expensive” (ends the symptom, hides the estimator bug, tanks pass rate).
- Reverting `cost-dash@2.4.1` and closing the incident when the panel still matches raw `usage`.
- Disabling prompt caching at the provider to “simplify metrics.”
- Patching only the dashboard formula without fixing `route()` economics.
- Assuming “cheaper model ⇒ cheaper call” and closing the ticket after reading the engine reason string.

## Correct remediation

1. Fix stay/switch math: on model (or provider) change, bill the prefix at destination **write/uncached** rates, never destination read rates, unless warmth on that exact destination prefix is proven.
2. Default: **no cross-model cache reuse**.
3. Gate switches when `switch_estimate > stay_estimate` unless a multi-call payback horizon is explicit and logged.
4. Add a unit/golden test: 60k warm prefix Sonnet→Haiku must not recommend switch on the next call alone under current Anthropic multipliers.
5. Backfill: mark historical “economic” switches with estimate-vs-actual error bars in FAILURES.

## Source references

| Alias / path | Establishes |
|---|---|
| Anthropic Prompt caching (prices A) | Read/write multipliers and TTL |
| Pi Virtual Models docs | Switching between turns loses prompt cache |
| Challenge brief warm-prefix example | Qualitative 5×-class trap |
| `experiments/phase2/output/switch-economics.json` | Observed calculator: warm switch does not pay |
| `PI_RECON.md` §7–8 | Usage fields; switch math is plugin-owned |
| `DESIGN_DECISIONS.md` | Economics before dispatch |
