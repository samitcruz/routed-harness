# Harbor evaluation (smoke)

**Pins**

| Component | Version |
|---|---|
| Harbor CLI | `0.28.0` (`uvx --from harbor@0.28.0`) |
| Pi coding agent | `@earendil-works/pi-coding-agent@1.8.0` (Harbor agent `version` + image bake) |
| Dataset | Local smoke task for H1/H2 wiring; SWE-rebench held-out IDs reserved for Phase 10 |

## Smoke vs held-out

- **Smoke (H1/H2):** local Harbor task `copperline/harbor-marker-smoke` under [`harbor/smoke/tasks/`](../harbor/smoke/tasks/). ID recorded in [`harbor/smoke/TASK_ID.txt`](../harbor/smoke/TASK_ID.txt).
- **Held-out:** the five IDs in [`HELDOUT.md`](../HELDOUT.md) — **do not** run them for wiring. See [`harbor/smoke/HELD_OUT_EXCLUDE.txt`](../harbor/smoke/HELD_OUT_EXCLUDE.txt).

Hub SWE-rebench download was not available without registry auth in this workspace; wiring uses a local non-held-out Harbor task under Docker instead.

## Docker preflight

```powershell
# Start Docker Desktop if needed, then:
.\experiments\phase2\scripts\harbor-preflight.ps1
```

Requires `docker ps` green and Harbor `0.28.0`. Schema still has **no** user `extensions` kwarg.

## Extension injection (H1/H2 closed)

Harbor Pi options cannot take arbitrary extension paths. Working method:

1. Thin subclass [`experiments/phase2/harbor_agent/routed_pi.py`](../experiments/phase2/harbor_agent/routed_pi.py) (`RoutedPi`).
2. Host paths in `ROUTED_HARBOR_EXTENSIONS` are uploaded to `/tmp/harbor-pi-agent/extensions/…`.
3. `RoutedPi` appends `--extension` on the `pi --print --mode json` command (same mechanism Harbor uses for max-turns).
4. Smoke task Dockerfile **preinstalls** Node 22 + Pi `1.8.0`; runs use `--ak skip_install=true` to avoid agent-setup timeouts.
5. Mock OpenAI on `host.docker.internal:8765` supplies completions without paid keys (K1 still required for real A/B/Best).

Scripts:

| Script | Role |
|---|---|
| [`harbor-preflight.ps1`](../experiments/phase2/scripts/harbor-preflight.ps1) | Docker + Harbor version + schema check |
| [`harbor-marker-smoke.ps1`](../experiments/phase2/scripts/harbor-marker-smoke.ps1) | H1 — marker extension |
| [`stage-routed-harness.ps1`](../experiments/phase2/scripts/stage-routed-harness.ps1) | Copy plugin tree into staging dir |
| [`harbor-best-smoke.ps1`](../experiments/phase2/scripts/harbor-best-smoke.ps1) | H2 — Best probe (`copperline/auto` registration) |
| [`mock-openai-server.mjs`](../experiments/phase2/scripts/mock-openai-server.mjs) | Local OpenAI-compatible stub |

## Evidence

| Gap | Evidence |
|---|---|
| **H1** | [`experiments/phase2/output/harbor-marker-trial/h1-summary.json`](../experiments/phase2/output/harbor-marker-trial/h1-summary.json) — session/`pi.txt` contains `routed-harness.phase2.marker` |
| **H2** | [`experiments/phase2/output/harbor-best-trial/h2-summary.json`](../experiments/phase2/output/harbor-best-trial/h2-summary.json) — `pi.txt` contains `routed-harness.boot` with `virtual: copperline/auto`; package staged under `experiments/phase2/output/staged-routed-harness/` |

## Provider keys (K1)

Real held-out A/B/Best needs API keys outside the repo and real `tiers.*` in `config/models.json` (local `npm run smoke` keeps `faux/*`). Full production Best should point `ROUTED_HARBOR_EXTENSIONS` at the staged package once the trial image includes runtime deps (`typebox`, etc.).

## Commands that worked

```powershell
.\experiments\phase2\scripts\harbor-preflight.ps1
.\experiments\phase2\scripts\harbor-marker-smoke.ps1
.\experiments\phase2\scripts\harbor-best-smoke.ps1
```
