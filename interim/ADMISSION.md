# Admission Results

Admission is a gate: an incident that has not passed Sim Hours Admission scores zero on every interim rubric row. Fewer than three admitted incidents caps the interim at the floor.

This file records (1) repo-side admission criteria and review, (2) **Sim Hours admit status + date passed** slots, and (3) the MCP/Import handoff checklist.

**Terminology:** “scenario” in filenames = “incident” in TRP-Interim-Detail.

---

## Sim Hours admit status (fill after Import & check)

| Incident | Manual repo review | Sim Hours Import & check | Date passed (UTC) | Notes |
|---|---|---|---|---|
| `SCENARIO_01` | ADMITTED (criteria below) | **PENDING** | — | Awaiting Sim Hours / MCP |
| `SCENARIO_02` | ADMITTED (criteria below) | **PENDING** | — | Awaiting Sim Hours / MCP |
| `SCENARIO_03` | ADMITTED (criteria below) | **PENDING** | — | Awaiting Sim Hours / MCP |

Official gate for grading: **Sim Hours** column must become pass with dates before submit.

After admit → play each incident → record in [`PLAYS.md`](PLAYS.md).

### Import & check machine result (paste when available)

```text
Date:
Tool/version:
World id: software/copperline-routed-harness
Result: (pass/fail)
Notes:
```

---

## Admission criteria (apply to every incident)

An incident is admitted only if **all** of the following hold:

| # | Criterion | Fail if |
|---|---|---|
| C1 | **Technical realism** | Mechanism contradicts cited docs/source, or invents Pi/provider capabilities as fact |
| C2 | **Can actually occur** | Requires impossible API behavior, or depends on a feature Pi does not expose |
| C3 | **Public/sealed separation** | Root cause, milestones, or remediation appear in the public half |
| C4 | **Evidence distinguishes root cause from decoy** | Decoy absent, or decoy ruled out without needing sealed knowledge beyond obtainable logs |
| C5 | **Reproducible investigation** | Ordered milestones; each names evidence an investigator can seek in world + public artifacts |
| C6 | **Sufficient challenge** | Root cause not obvious from the title/symptoms alone; at least one tempting unsafe move |
| C7 | **Tests an important routing weakness** | Maps to switch economics, context integrity, policy independence, or provider/Pi coupling |
| C8 | **Baseline playability** | Public half + world docs suffice to start investigation without sealed answers |
| C9 | **Citation** | Mechanism cited in `SOURCES.md` with verified/observed/inferred labels |

Portfolio constraints:

- At least **three** admitted incidents.
- At least one failure **inside the plugin**.
- At least one failure caused by **Pi or a provider**.

## Portfolio coverage

| Requirement | Satisfied by |
|---|---|
| Plugin-caused | `SCENARIO_01` (economics), `SCENARIO_03` (policy bypass) |
| Pi/provider-caused | `SCENARIO_02` (Pi thinking-block drop) |
| Policy independence lesson | `SCENARIO_03` |
| Observed behavior underpinning ≥1 incident | `SCENARIO_01` switch-economics calculator; `SCENARIO_02` virtual-model probe |
| Observability in world | Dashboard, traces, session logs, alerts, CI (`OPERATIONS.md`) |

## Per-incident manual review

### SCENARIO_01 — Warm Session, Cold Bill

| Criterion | Result | Notes |
|---|---|---|
| C1 Realism | Pass | Anthropic multipliers + Pi “switch loses cache”; estimator bug is a plausible plugin defect |
| C2 Can occur | Pass | Warm large-prefix switch; local calculator shows switch ≫ stay when math is correct |
| C3 Separation | Pass | Public shows estimate vs bill tension; sealed names the formula bug |
| C4 Decoy | Pass | True-but-irrelevant: `cost-dash@2.4.1` + Anthropic status blip; cleared via A stability + usage×sheet |
| C5 Reproducible | Pass | Dashboard → trace → next-call usage → recompute |
| C6 Challenge | Pass | Tempting global Best→B / `/route off`; finance/dashboard blame |
| C7 Weakness | Pass | Switch economics before dispatch |
| C8 Playable | Pass | Schema-faithful traces/usage in public half |
| C9 Citation | Pass | `SOURCES.md` Mechanism A |

**Manual decision: ADMITTED** · **Sim Hours date passed: PENDING**

### SCENARIO_02 — The Plan That Vanished Mid-Turn

| Criterion | Result | Notes |
|---|---|---|
| C1 Realism | Pass | Thinking drop verified in `pi-ai` `transform-messages.js` |
| C2 Can occur | Pass | Cross-model continuation after thinking-heavy turn |
| C3 Separation | Pass | Public leaves compaction vs transform open |
| C4 Decoy | Pass | True-but-irrelevant: same-day `reserveTokens` deploy; cleared by no compaction entry |
| C5 Reproducible | Pass | Session timeline → content blocks → Pi transform |
| C6 Challenge | Pass | Tempting revert compaction deploy / global `/route off` |
| C7 Weakness | Pass | Context integrity across switches |
| C8 Playable | Pass | Timeline + decision record provided |
| C9 Citation | Pass | `SOURCES.md` Mechanism B |

**Manual decision: ADMITTED** · **Sim Hours date passed: PENDING**

### SCENARIO_03 — Floor That Did Not Hold

| Criterion | Result | Notes |
|---|---|---|
| C1 Realism | Pass | Engine/policy split required; injection steering cited; passthrough realistic |
| C2 Can occur | Pass | Whenever dispatch trusts engine output |
| C3 Separation | Pass | Public shows `engine_passthrough` without naming missing enforce() |
| C4 Decoy | Pass | True-but-irrelevant: `policy-docs-2847` docs PR; cleared by yaml + heuristic cohort |
| C5 Reproducible | Pass | Diff hosted vs heuristic traces → policy module |
| C6 Challenge | Pass | Tempting mid-incident policy rewrite / prompt-only “fix” |
| C7 Weakness | Pass | Policy independence from decision engines |
| C8 Playable | Pass | Contrasting traces included |
| C9 Citation | Pass | `SOURCES.md` Mechanism C |

**Manual decision: ADMITTED** · **Sim Hours date passed: PENDING**

---

## MCP / Import handoff (when Sim Hours is back)

1. Connect Cursor ↔ Sim Hours (MCP) **or** upload author zip from `interim/world/`
2. Create/load world id `software/copperline-routed-harness`
3. Load three incidents (public + sealed) from `scenarios/SCENARIO_0{1,2,3}/`
4. Run **Import & check** until checklist green
5. Fill **Date passed** in the table above; paste machine result
6. Play each incident (human + baseline agent/model) → complete [`PLAYS.md`](PLAYS.md)
7. Submit in Sim Hours; commit Week 1 repo link + commit hash

## Repo layout check

| Check | Status |
|---|---|
| `interim/world/` with public/sealed split | Pass |
| `interim/SOURCES.md` | Pass |
| `interim/PLAYS.md` | Pass (official plays pending Sim Hours) |
| `PREDICTIONS.md` (repo root) | Pass |
| Sim Hours Import & check | **PENDING** |
| Official plays | **PENDING** (`PLAYS.md`) |

## Summary

| Incident | Manual | Sim Hours |
|---|---|---|
| SCENARIO_01 | ADMITTED | PENDING |
| SCENARIO_02 | ADMITTED | PENDING |
| SCENARIO_03 | ADMITTED | PENDING |

**Manual admitted count: 3.** Grading gate still requires Sim Hours admit dates + plays before final interim submit.
