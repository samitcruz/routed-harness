# Routed Harness

Pi coding-agent **extension** for policy-controlled model routing (TRP2 Week 1).  
Depends on published `@earendil-works/pi-coding-agent` — **does not** vendor Pi source.

## Status

- Phases 3–6: virtual `copperline/auto`, engines, policy, economics, signals, `route_subtask`
- Harbor H1/H2 smoke closed under Docker — see [docs/HARBOR.md](docs/HARBOR.md)
- Design: [DESIGN.md](DESIGN.md)

## Install

```bash
npm install
```

Requires Node 20+ and the peer package (installed as a devDependency for local smoke).

## Run with Pi CLI

```bash
# Interactive Best (after replacing faux/* in config/models.json with real models + credentials)
npx pi -e ./src/index.ts --model copperline/auto

# Status / disable routing (inside a Pi session)
/route
/route off
```

Point `config/models.json` `tiers.strong` / `tiers.cheap` at catalog models your auth can use before Harbor Best.

## Smoke test (no paid APIs)

```bash
npm run smoke
```

Uses a faux provider; expects `experiments/phase3/output/smoke/traces/decisions.jsonl`.

## Harbor smoke

```powershell
.\experiments\phase2\scripts\harbor-preflight.ps1
.\experiments\phase2\scripts\harbor-marker-smoke.ps1
.\experiments\phase2\scripts\harbor-best-smoke.ps1
```

Details: [docs/HARBOR.md](docs/HARBOR.md).

## Held-out eval

See [HELDOUT.md](HELDOUT.md). A / B / Best on those five tasks is Phase 10 (needs K1 + real model pins).

## Repo hygiene

Commit the plugin (`src/`, `config/`), design/docs, and eval artifacts. Do **not** copy Pi’s source tree into this repository.
