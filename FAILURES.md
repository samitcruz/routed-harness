# FAILURES.md

Failures observed during Week 1 Routed Harness evaluation (tuning + held-out).  
Mapped to interim `PREDICTIONS.md` scenarios where the **mechanism** matches.

## Observed failures

### F1 — Harbor agent-setup nvm clone TLS failure (held-out SWE-rebench)

| Field | Value |
|---|---|
| **When** | First held-out wave (`skip_install=false`) |
| **Mechanism** | Trial environment installs Node via nvm; `git clone` of nvm repo fails with GnuTLS / early EOF; Pi never starts |
| **Evidence** | e.g. `runs/01-best-nesquena__hermes-webui-330_interface/jobs/.../trial.log` — `Failed to clone nvm repo`, `NonZeroAgentExitCodeError` |
| **Impact** | Best (and often A/B) produce no routing decisions; Harbor may still exit 0/1/2 depending on job wrapper |
| **Mitigation** | Bake Node 22 + Pi 1.8.0 into held-out task Dockerfiles; re-run with `skip_install=true` (`scripts/heldout-run.ps1`) |
| **PREDICTIONS map** | Not SCENARIO_01/02/03 (infra/setup, not router economics / thinking-drop / policy floor) |

### F2 — Docker daemon dropped mid held-out suite

| Field | Value |
|---|---|
| **When** | After task 1–2 wave |
| **Mechanism** | Host Docker Desktop became unavailable (`Docker daemon is not running`); subsequent `harbor run` exited quickly (exit 2) |
| **Evidence** | `runs/02-a-pyinfra-dev__pyinfra-1679_interface/harbor-run.err.log`; manifest rows with `harborExit: 2` |
| **Impact** | Tasks 3–5 first-pass incomplete until retry |
| **PREDICTIONS map** | Not SCENARIO_01/02/03 |

### F3b — Held-out Dockerfile bake used Node 22.14 (< Pi engine floor)

| Field | Value |
|---|---|
| **When** | Second held-out wave (Node tarball bake) |
| **Mechanism** | Pi 1.8.0 requires `node>=22.19`; install with 22.14 left `pi` broken / build failed |
| **Evidence** | trial.log `EBADENGINE` + docker build exit 1 on `pi --version` |
| **Mitigation** | Bump bake to Node **22.21.1** (verified local `docker build`) |
| **PREDICTIONS map** | Not SCENARIO_01/02/03 |

### F3 — Live smoke stalled uploading typebox tree (tuning)

| Field | Value |
|---|---|
| **When** | First live Best smoke attempt |
| **Mechanism** | `RoutedPi` per-file upload of `node_modules/typebox` hung trial before agent work |
| **Evidence** | Trial log flooded with mkdir/chmod for typebox paths; process force-stopped |
| **Mitigation** | Removed typebox runtime dep; `route_subtask` uses plain JSON Schema |
| **PREDICTIONS map** | Not SCENARIO_01/02/03 |

### F4 — Disk full / Docker I/O during final held-out wave

| Field | Value |
|---|---|
| **When** | Final re-run after Node 22.21.1 bake verified |
| **Mechanism** | Host volume nearly full (~6 GB free); staging `Copy-Item` and Docker containerd writes fail (`There is not enough space on the disk`, `input/output error`) |
| **Evidence** | Suite log exit 1 on `stage-routed-harness.ps1`; trial.log `failed to solve: write ... meta.db: input/output error` |
| **Impact** | Remaining held-out cells aborted; Best routing evidence still only from live smoke |
| **Next** | Free disk, repair/restart Docker Desktop, re-run `.\scripts\heldout-run.ps1` |
| **PREDICTIONS map** | Not SCENARIO_01/02/03 |

## Scenario occurrence vs PREDICTIONS.md


| Scenario | Predicted p | Occurred in our runs? | Notes |
|---|---|---|---|
| SCENARIO_01 Warm Session, Cold Bill | 0.62 | **No** (as of writeup) | No multi-turn Best held-out session with measurable cacheWrite vs estimate disagreement yet |
| SCENARIO_02 Plan Vanished Mid-Turn | 0.48 | **No** | No confirmed cross-model thinking-drop incident in FAILURES evidence |
| SCENARIO_03 Floor That Did Not Hold | 0.28 | **No** | Policy unit tests pass; no held-out sensitive-path under-floor dispatch observed |

Brier score computed in `RESULTS.md` from these binary outcomes.
