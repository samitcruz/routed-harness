# Routed Harness

Pi coding-agent **extension** for policy-controlled model routing (TRP2 Week 1).  
Depends on published `@earendil-works/pi-coding-agent@1.8.0` — **does not** vendor Pi source.

## Final deliverables

| File / path | Role |
|---|---|
| `src/`, `config/`, `agents/` | Plugin |
| `POLICY.md`, `POLICY.yaml` | Policy (YAML also under `config/policy.yaml`) |
| `DESIGN.md`, `PI_RECON.md`, `plan.md`, `SUBTASK.md` | Design / recon |
| `HELDOUT.md` | Locked five SWE-rebench IDs |
| `PREDICTIONS.md` | Interim freeze (do not rewrite probabilities) |
| `RESULTS.md`, `FAILURES.md`, `CLAIMS.md`, `MEMO.md`, `KNOWN_GAPS.md` | Final writeup |
| `runs/`, `traces/` | Eval artifacts (no secrets) |
| `docs/HARBOR.md` | Harbor 0.28.0 runbook |

## Install

```bash
npm install
```

Keys: copy `.env.example` → gitignored `.env`, then `. .\scripts\use-env.ps1`.

## Run with Pi

```bash
npx pi -e ./src/index.ts --model copperline/auto
```

`/route` · `/route off` inside a session. Tiers in `config/models.json` (live pins: Google cheap + Anthropic strong).

## Smoke

```bash
npm run smoke
npm test
```

Live Harbor Best (real keys):

```powershell
. .\scripts\use-env.ps1
.\experiments\phase2\scripts\harbor-live-smoke.ps1
```

Held-out A/B/Best: `.\scripts\heldout-run.ps1` (needs free disk + healthy Docker). See `docs/HARBOR.md`.

## Hygiene

- Never commit `.env` or API keys.
- Never vendor Pi source into this repo.
- Engine lock: `config/engine-lock.json` → Best = **heuristic**.
