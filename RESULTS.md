# RESULTS.md

Week 1 final evaluation results for Routed Harness.  
**Held-out IDs only** (from [`HELDOUT.md`](HELDOUT.md)). Free/trial API keys; low `max_turns`.

## Pins

| Role | Provider / model |
|---|---|
| A (strong) | `anthropic/claude-haiku-4-5` |
| B (cheap) | `google/gemini-2.5-flash-lite` |
| Best | `copperline/auto` + engine **`heuristic`** ([`config/engine-lock.json`](config/engine-lock.json)) |
| Harbor / Pi | `0.28.0` / `1.8.0` |

## Routing proof (non-held-out live smoke)

Before held-out, a real-key Harbor Best smoke on `copperline/harbor-marker-smoke` produced:

- `routed-harness.boot` (phase 7, heuristic, virtual `copperline/auto`)
- `routed-harness.decision` → dispatch `anthropic/claude-haiku-4-5`
- `routed-harness.receipt`

Evidence: [`experiments/phase2/output/harbor-live-smoke/live-summary.json`](experiments/phase2/output/harbor-live-smoke/live-summary.json), copies under [`traces/live-smoke/`](traces/live-smoke/).

## Held-out matrix (latest attempt per cell)

Source: [`runs/heldout-manifest.jsonl`](runs/heldout-manifest.jsonl) (latest row per config×task).  
`reward` / agent success are **not** claimed as SWE-rebench passes — most trials failed in **environment/agent setup** before useful grading (see [`FAILURES.md`](FAILURES.md)).

| Task | A harborExit | B harborExit | Best harborExit | Best routing evidence in run artifacts |
|---|---|---|---|---|
| `nesquena__hermes-webui-330_interface` | 0/1 (waves) | 0 | 0 | **0** (setup/build failed before Pi route) |
| `pyinfra-dev__pyinfra-1679_interface` | 0 | 0 | 0/120 | **0** |
| `copier-org__copier-2646` | 0/120 | 0/120 | 0 | **0** |
| `olofk__fusesoc-776_interface` | 1/2 | 2 | 2 | **0** |
| `sigma67__ytmusicapi-909_interface` | 2 | 2 | 2 | **0** |

Machine-readable snapshot: [`runs/heldout-latest-summary.json`](runs/heldout-latest-summary.json).

### Blocking infra (honest)

1. **nvm clone TLS** during Harbor Pi agent-setup on stock SWE images (`skip_install=false`).
2. **Node bake < 22.19** failed Pi engine requirements (fixed to **22.21.1** locally).
3. **Disk exhaustion / Docker I/O errors** mid final wave (`There is not enough space on the disk`, containerd `input/output error`) — Harbor cannot continue until disk/Docker is repaired.

Held-out Best therefore does **not** yet demonstrate in-task routing decisions. Live smoke remains the positive control for the plugin under real keys.

## Hosted substitute

One smoke Best with `ROUTED_ENGINE=hosted` completed; Best locked to **heuristic** ([`config/engine-lock.json`](config/engine-lock.json)).

## Brier score vs PREDICTIONS.md

Outcomes = whether the scenario **mechanism** appeared in our Week 1 runs (per [`FAILURES.md`](FAILURES.md) mapping). Infra failures do not count as SCENARIO_01/02/03.

| Scenario | p (committed) | Occurred o | (p−o)² |
|---|---|---|---|
| SCENARIO_01 Warm Session, Cold Bill | 0.62 | 0 | 0.3844 |
| SCENARIO_02 Plan Vanished Mid-Turn | 0.48 | 0 | 0.2304 |
| SCENARIO_03 Floor That Did Not Hold | 0.28 | 0 | 0.0784 |
| **Mean Brier** | | | **0.2311** |

## Reproduce

```powershell
. .\scripts\use-env.ps1
.\experiments\phase2\scripts\harbor-live-smoke.ps1
# Requires free disk + healthy Docker:
.\scripts\heldout-run.ps1 -MaxTurns 4
.\scripts\summarize-heldout.ps1
```
