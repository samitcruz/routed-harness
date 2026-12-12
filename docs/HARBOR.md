# Harbor evaluation

**Pins**

| Component | Version |
|---|---|
| Harbor CLI | `0.28.0` (`uvx --from harbor@0.28.0`) |
| Pi coding agent | `@earendil-works/pi-coding-agent@1.8.0` (Harbor agent `version` + image bake) |
| Dataset | Local smoke for wiring; SWE-rebench held-out IDs in [`HELDOUT.md`](../HELDOUT.md) |

## Free-tier note

Provider keys in gitignored `.env` are free/trial. Keep `max_turns` low, serialize A/B/Best, and stop a provider’s remaining runs on hard 429/quota. Record quota failures in `FAILURES.md` — do not omit them from RESULTS.

## Smoke vs held-out

- **Smoke (H1/H2/live):** local Harbor task `copperline/harbor-marker-smoke` under [`harbor/smoke/tasks/`](../harbor/smoke/tasks/).
- **Held-out:** five IDs in [`HELDOUT.md`](../HELDOUT.md) — do not tune on them.

## Docker preflight

```powershell
.\experiments\phase2\scripts\harbor-preflight.ps1
```

## Keys

```powershell
# Paste secrets into gitignored .env (see .env.example), then:
. .\scripts\use-env.ps1
```

Pi/Harbor expect `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`. [`RoutedPi`](../experiments/phase2/harbor_agent/routed_pi.py) forwards those plus `ROUTED_*` into the trial.

## Live Best smoke (real keys)

```powershell
. .\scripts\use-env.ps1
.\experiments\phase2\scripts\harbor-live-smoke.ps1
```

- Stages full plugin + `typebox` via [`stage-routed-harness.ps1`](../experiments/phase2/scripts/stage-routed-harness.ps1)
- Injects staged package with `RoutedPi` + `--extension`
- `max_turns=3`, `ROUTED_BEST=1` forces virtual `copperline/auto` after load
- Evidence: `experiments/phase2/output/harbor-live-smoke/`

## Hosted-substitute trial (optional, low cost)

```powershell
. .\scripts\use-env.ps1
.\experiments\phase2\scripts\harbor-hosted-trial.ps1
```

Locks Best engine in `config/engine-lock.json` (default remains `heuristic`).

## Held-out A / B / Best

```powershell
. .\scripts\use-env.ps1
.\scripts\heldout-run.ps1              # all 15
.\scripts\heldout-run.ps1 -Config Best -TaskIndex 1
```

| Config | Model |
|---|---|
| A | `anthropic/claude-haiku-4-5` |
| B | `google/gemini-2.5-flash-lite` |
| Best | Routed Harness (`copperline/auto`) + locked engine |

Outputs: `runs/`, Best traces: `traces/`.

## Extension injection (H1/H2 closed)

Harbor Pi options cannot take arbitrary extension paths. Working method:

1. Thin subclass [`experiments/phase2/harbor_agent/routed_pi.py`](../experiments/phase2/harbor_agent/routed_pi.py) (`RoutedPi`).
2. Host paths in `ROUTED_HARBOR_EXTENSIONS` uploaded to `/tmp/harbor-pi-agent/extensions/…`.
3. `RoutedPi` appends `--extension` and forwards provider/routing env.
4. Smoke Dockerfile preinstalls Node 22 + Pi `1.8.0`; runs use `--ak skip_install=true`.
5. Staged package is source-only (no `node_modules`); `route_subtask` uses plain JSON Schema so trials do not upload typebox file-by-file.
6. Held-out SWE-rebench Dockerfiles bake **Node 22.21.1 + Pi 1.8.0** (Pi needs `node>=22.19`). Use `--ak skip_install=true` so agent setup does not re-run flaky nvm clones.

## Prior evidence

| Gap | Evidence |
|---|---|
| **H1** | `experiments/phase2/output/harbor-marker-trial/h1-summary.json` |
| **H2** | `experiments/phase2/output/harbor-best-trial/h2-summary.json` |
| **Live** | `experiments/phase2/output/harbor-live-smoke/live-summary.json` |
