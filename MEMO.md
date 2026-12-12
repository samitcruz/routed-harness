# MEMO.md — Week 1 Routed Harness

## What we shipped

Routed Harness is a Pi **1.8.0** extension that registers virtual model `copperline/auto`, runs observe → engine → policy → economics → dispatch per LLM call, writes decision JSONL / session custom entries, and emits an end-of-task **receipt** (Phase 7).

Harbor **0.28.0** has no `extensions` kwarg; we inject via [`RoutedPi`](experiments/phase2/harbor_agent/routed_pi.py) upload + `--extension`, forwarding provider keys and `ROUTED_*` into the trial.

## What worked

- Unit tests (policy, economics, signals, receipt, subtask).
- **Live Best smoke** with free-tier keys: boot + decision + receipt; dispatch to `anthropic/claude-haiku-4-5` ([`traces/live-smoke/`](traces/live-smoke/), [`experiments/phase2/output/harbor-live-smoke/`](experiments/phase2/output/harbor-live-smoke/)).
- Hosted-substitute trial recorded; Best locked to **heuristic**.
- HELDOUT task packages downloaded; SWE base images pulled; Dockerfiles patched to bake **Node 22.21.1 + Pi 1.8.0**.

## What blocked held-out grading

Held-out A/B/Best were **attempted on all five IDs**, but agents largely never reached useful SWE work:

1. nvm TLS during agent-setup  
2. underspec Node bake (<22.19)  
3. **disk exhaustion / Docker I/O errors** on the final wave  

Details: [`FAILURES.md`](FAILURES.md), matrix: [`RESULTS.md`](RESULTS.md).

## Claims & predictions

See [`CLAIMS.md`](CLAIMS.md) and Brier table in [`RESULTS.md`](RESULTS.md) (mean **0.2311**; no SCENARIO_01/02/03 mechanism hits).

## How to finish held-out properly

1. Free ≥20–40 GB on `C:` and restart Docker Desktop until `docker info` is clean.  
2. `. .\scripts\use-env.ps1`  
3. `.\scripts\heldout-run.ps1 -MaxTurns 4`  
4. `.\scripts\summarize-heldout.ps1` and refresh RESULTS reward columns from actual verifier outputs.
