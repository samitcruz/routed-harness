# CLAIMS.md

Claims about Routed Harness for the Week 1 final. Each claim cites evidence paths.

| ID | Claim | Evidence |
|---|---|---|
| C-virt | Virtual `copperline/auto` registers and `route()` dispatches live tiers under real keys | `experiments/phase2/output/harbor-live-smoke/live-summary.json`; `traces/live-smoke/` (`routed-harness.boot` / `.decision` / `.receipt`) |
| C-pol | Policy evaluates independently of the engine recommendation | Unit tests `tests/unit/*.test.mjs`; decision records include `policy.ruleId` / `policy.decision` |
| C-eng | Heuristic and hosted-substitute engines are swappable via `ROUTED_ENGINE` | Live smoke (`heuristic`) + `experiments/phase2/output/harbor-hosted-trial/` + `config/engine-lock.json` |
| C-obs | Decisions are reconstructable from session custom entries + receipt | `src/observability/{trace,receipt}.ts`; live-smoke receipt |
| C-eval | A / B / Best were **attempted** on all five `HELDOUT.md` IDs under free-tier caps | `runs/heldout-manifest.jsonl`; infra outcomes in `FAILURES.md` / `RESULTS.md` |

## Non-claims

- We do **not** claim SWE-rebench task solves or graded rewards on held-out (agent/setup/disk blocked useful runs).
- We do **not** claim held-out Best routing traces (positive control is live smoke only).
- We do **not** claim optimal switch economics under warm cache (C1–C4 open).
- We do **not** claim a live TypeSafe/Jev classifier (hosted uses substitute).
- Free/trial API keys and local disk limits constrained depth and completion.
