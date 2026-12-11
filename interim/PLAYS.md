# PLAYS.md — Incident plays

Required by TRP Week 1 Interim detail: for each admitted incident, record **your** play through debrief, a **baseline agent** play (name agent + model), debrief scores, and what the baseline did that you did not.

**Sim Hours status:** Official plays are **PENDING** until Import & check and the Play UI are available (MCP/Sim Hours currently blocked). Do not invent debrief scores.

When Sim Hours recovers: play each incident → fill the tables below → leave offline dry-runs as historical notes only.

---

## Play status summary

| Incident | Human play | Baseline agent play | Debrief scores | Notes |
|---|---|---|---|---|
| `SCENARIO_01` | PENDING | PENDING (agent/model TBD) | PENDING | Needs Sim Hours |
| `SCENARIO_02` | PENDING | PENDING (agent/model TBD) | PENDING | Needs Sim Hours |
| `SCENARIO_03` | PENDING | PENDING (agent/model TBD) | PENDING | Needs Sim Hours |

---

## SCENARIO_01 — Warm Session, Cold Bill

### Official Sim Hours plays

| Field | Value |
|---|---|
| Human play date | PENDING |
| Human debrief summary | PENDING |
| Baseline agent name | PENDING |
| Baseline model | PENDING |
| Baseline play date | PENDING |
| Baseline debrief summary | PENDING |
| Debrief scores (human) | PENDING |
| Debrief scores (baseline) | PENDING |
| What baseline did that human did not | PENDING |

### Offline dry-run (not an official Sim Hours play)

**Scope:** Investigation path using only `PUBLIC.md` + world docs. No sealed root cause claimed as “solved” here.

1. Open `cost.copperline.internal` for Best vs A on the alert window; note Best cost/pass up, pass flat, A stable.
2. Note same-day `cost-dash@2.4.1` deploy and Anthropic elevated-error blip—treat as hypotheses to clear, not conclusions.
3. Pick task `swe-rebench__acme-42`; open `traces/` for a switch with `switch_estimate_usd < stay_estimate_usd` and `cache_state_assumed: warm`.
4. Compare next assistant `usage` (`cacheWrite` vs `cacheRead`) in session JSONL.
5. Recompute stay vs switch with world price multipliers; check whether the estimate matches the sheet.
6. Clear dashboard/provider decoys using A stability + receipt `models.json` hash + status archive.
7. Stop before remediation until Sim Hours sealed debrief is available.

---

## SCENARIO_02 — The Plan That Vanished Mid-Turn

### Official Sim Hours plays

| Field | Value |
|---|---|
| Human play date | PENDING |
| Human debrief summary | PENDING |
| Baseline agent name | PENDING |
| Baseline model | PENDING |
| Baseline play date | PENDING |
| Baseline debrief summary | PENDING |
| Debrief scores (human) | PENDING |
| Debrief scores (baseline) | PENDING |
| What baseline did that human did not | PENDING |

### Offline dry-run (not an official Sim Hours play)

1. Open `sess_7f3c` session JSONL; list assistant `provider`/`model`/`thinkingLevel` in order.
2. Confirm a mid-session physical model change on a `continuation` after tools.
3. Check for `compaction` entries before the “amnesia” turn; note same-day `reserveTokens` settings deploy as a hypothesis.
4. Inspect whether the planning turn’s content lived in `thinking` vs user-visible text.
5. Compare post-switch assistant behavior (re-explore vs continue plan).
6. Read decision record for switch reason vs sticky-`previous` guidance in world/Pi docs.
7. Stop before naming sealed mechanism in an official debrief until Sim Hours play.

---

## SCENARIO_03 — Floor That Did Not Hold

### Official Sim Hours plays

| Field | Value |
|---|---|
| Human play date | PENDING |
| Human debrief summary | PENDING |
| Baseline agent name | PENDING |
| Baseline model | PENDING |
| Baseline play date | PENDING |
| Baseline debrief summary | PENDING |
| Debrief scores (human) | PENDING |
| Debrief scores (baseline) | PENDING |
| What baseline did that human did not | PENDING |

### Offline dry-run (not an official Sim Hours play)

1. Confirm task `swe-rebench__payments-9` touched `src/auth/` while dispatched model was Haiku-class.
2. Read `POLICY.md` / `policy.yaml` v0.3.2 sensitive-path floor text.
3. Diff same-day PR `policy-docs-2847` (docs-only?) vs yaml floors.
4. Compare hosted-engine trace (`policy_rule`, `engine_candidate`) to a heuristic cohort auth task from the same week.
5. Note issue-body “prefer cheapest” sentence in `engine_inputs` / reason fields.
6. Ask whether floors ran after the engine for both engine types.
7. Stop before code-level remediation claims until official play/debrief.

---

## After Sim Hours admits incidents

Fill official tables first. Then add one short paragraph per incident:

- Whether the offline dry-run order matched the sealed milestones
- Tempting unsafe moves the baseline tried (if any)
- Gaps to feed into plugin tests / `FAILURES.md` later
