# Phase 2 probes (temporary)

Not production routing code. Used to validate Pi 1.8.0 + Harbor assumptions.

| Path | Purpose |
|---|---|
| `scripts/virtual-model-probe.mjs` | Virtual model routing with faux provider |
| `scripts/switch-economics.mjs` | Stay-vs-switch cost calculator (doc prices) |
| `scripts/marker-load-probe.mjs` | Load `probes/harbor-marker.ts` via Pi SDK |
| `probes/harbor-marker.ts` | Extension load marker |
| `output/` | Experiment logs and JSON evidence |

See `PHASE2_VALIDATION.md` and `KNOWN_GAPS.md` at repo root.
