# PREDICTIONS.md

**FREEZE:** Probabilities below were set for interim commit. **Do not edit them after Wednesday 20:00 UTC** (TRP-Interim-Detail). If a later correction is required, append a dated amendment that preserves these original rows—never overwrite silently.

**Committed at interim.** Do not silently revise probabilities after observing outcomes.

**Question estimated:** Probability that a failure matching the scenario’s **mechanism** appears in *our* Week 1 implementation or evaluation runs (tuning or held-out), sufficiently that it would belong in `FAILURES.md` or force a same-week code fix.

Scale: `0` = will not occur; `1` = certain to occur in our runs this week.

---

## SCENARIO_01 — Warm Session, Cold Bill

| Field | Value |
|---|---|
| **Probability** | **0.62** |
| **Mechanism** | Plugin stay/switch estimator underprices destination cache writes on warm prefixes |

### Reasoning

- The challenge brief and Anthropic multipliers make the trap structural: warm switch is often more expensive on the next call even when the destination list price is lower.
- Our accepted design *requires* switch economics before dispatch (`DESIGN_DECISIONS.md`), so we will implement an estimator—first versions commonly miss write premiums, cross-model non-reuse, or TTL edge cases.
- Local calculator `experiments/phase2/output/switch-economics.json` already shows the correct math rejects warm Sonnet→Haiku on the next call (~3.27×). That raises the chance we *test* the path and either (a) ship a bug visible in actual usage drift, or (b) catch it in unit tests before Harbor—only (a) counts as scenario occurrence. We still expect at least one real Best run where estimate and `cacheWrite` disagree during iteration.
- Not higher because Agent 1’s Phase 2 work is explicitly probing economics early; a careful implementation may avoid production-visible burn.

### Assumptions

- We run Best on multi-turn tasks with large prefixes (likely).
- We enable mid-session step-downs (likely if heuristic is cost-seeking).
- “Occurrence” includes tuning runs, not only held-out RESULTS.

---

## SCENARIO_02 — The Plan That Vanished Mid-Turn

| Field | Value |
|---|---|
| **Probability** | **0.48** |

### Reasoning

- The thinking-drop mechanism is **certain in Pi** whenever we cross-model switch after a thinking-bearing assistant message (`transform-messages.js`).
- Whether it becomes a **noticed failure** this week depends on routing policy: if `route()` sticks to `previous` on `continuation` (as Pi docs and `jev-router` patterns encourage), visible amnesia incidents are rarer.
- Virtual-model probe shows our stack *can* dispatch a different physical model on continuation when the router chooses—so the trigger is available if the heuristic is aggressive.
- Mid probability: mechanism hard; operational incident medium. Quality tickets like PLAT-1847 may be informal rather than FAILURES.md entries.

### Assumptions

- Best uses thinking `high` on planning turns for hard tasks.
- We do not yet have a hard no-switch-on-thinking policy at interim time.
- Faux-provider probes do not themselves count as this failure; Harbor/real sessions do.

---

## SCENARIO_03 — Floor That Did Not Hold

| Field | Value |
|---|---|
| **Probability** | **0.28** |

### Reasoning

- Design docs make independent `policy.enforce` non-negotiable; implementing two engines behind one interface creates a real risk of a hosted-only shortcut, but it is also the most reviewed boundary.
- Prompt-steering of hosted engines is a known external risk (brief’s injection alias); if we ship a hosted engine this week, exposure rises.
- Probability stays **below** the economics scenario because: (1) floors are easier to unit-test than cache math; (2) we may ship heuristic-only first; (3) Audit-style detection may catch bugs before held-out runs.
- Not near zero: any `engine_passthrough` or “trust classifier” branch would instantiate this scenario exactly, and time pressure favors shortcuts.

### Assumptions

- “Occur” means a run where dispatched model is below the sensitive floor while sensitive paths were in context, or an explicit failing policy regression test we record as a failure.
- If hosted engine ships after interim, probability applies to remaining week days only—still scored against this committed number.

---

## Calibration notes

| Scenario | p | Spread rationale |
|---|---|---|
| 01 | 0.62 | Highest: economics are subtle and we must build them |
| 02 | 0.48 | Mechanism certain, incident conditional on sticky routing |
| 03 | 0.28 | Lowest: explicit design focus; still nonzero under deadline pressure |

Probabilities are intentionally **unequal**. They are not targets to hit; final Brier scoring compares these rows to `FAILURES.md` after the week’s runs.

### Original commitment stamp

- **Authoring agent:** Interim submission owner (Agent 2 — Sim Hours)
- **Date:** 2026-12-08 (interim authoring date)
- **Based on:** challenge docs, `PI_RECON.md`, `DESIGN_DECISIONS.md`, Phase 2 experiment artifacts listed in `interim/SOURCES.md`
- **Not based on:** held-out RESULTS (not available yet)
- **Pre-MCP polish (2026-12-09):** Freeze banner + detail-PDF cross-check only. **Probabilities unchanged** (0.62 / 0.48 / 0.28).
