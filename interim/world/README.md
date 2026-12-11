# Copperline Agent Platform — Sim Hours World

**Sim Hours world id (intended):** `software/copperline-routed-harness`

Copperline is the fictional **payments** company from the Week 1 brief. This world describes its coding-agent platform as engineers and operators experience it: Pi as the harness, the Routed Harness plugin as the in-session router, providers and prompt caches as the economic substrate, Harbor as the evaluation path, and the dashboards/traces used when routing goes wrong.

## Who works here and what they do

Engineers use Pi on day-to-day payments-platform work, for example:

- Fixes and refactors in `auth/`, `payments/`, ledger, and crypto-adjacent services
- Harbor SWE-rebench-style issue→patch→test loops on internal and benchmark repos
- Tuning Best (routed) against pinned baselines A (strong) and B (cheap)

Operators (platform, routing, policy, cost, eval) own the plugin, policy files, CI/Harbor wiring, and cost alerts—not the merchant payment rails themselves.

## What this world is for

Investigators (and the baseline Admission agent) use only **public** scenario material plus these world files. Root causes live only under each scenario’s `SEALED.md`.

## Document map

| File | Contents |
|---|---|
| `SYSTEM_MAP.md` | Components, request path, data stores |
| `ACTORS_AND_OWNERSHIP.md` | People and who owns what |
| `OPERATIONS.md` | CI, Harbor, dashboards, traces, observability, incident workflow |
| `PROVIDERS_AND_ECONOMICS.md` | Model pool, prices, cache lifetimes, switch math |
| `scenarios/` | Public symptoms and sealed answers (separate files) |

## Observability map (Sim Hours checklist)

Responders always have somewhere to look. Details live in `OPERATIONS.md`.

| Surface | Where | Used for |
|---|---|---|
| Cost dashboard | `cost.copperline.internal` | Cost/pass, cache-write share, switch counts |
| Decision traces | `traces/*.jsonl` | Engine I/O, policy rule, stay/switch estimates, dispatch |
| Session JSONL | Harbor `pi/sessions/` / agent dir | Physical model, thinking blocks, compaction, usage |
| Alerts | Slack `#agent-cost`, `#agent-quality` | Threshold pages |
| CI / Harbor | Nightly Best + A/B trials | Pass/fail, receipts, plugin-load markers |
| Human controls | `/route`, `/route off`, end-of-task receipt | Live routing status and override |

## Platform snapshot (factual basis)

| Item | Value | Evidence class |
|---|---|---|
| Harness | Pi coding agent `@earendil-works/pi-coding-agent` 1.8.0 | Verified in workspace install |
| Routing integration | Virtual model `route()` preferred over mid-session `setModel` for per-call routing | Pi Virtual Models docs; recon |
| Policy | Engines recommend; policy enforces floors/ceilings after the engine | Design decision (Copperline); not a Pi built-in |
| Eval | Harbor Pi agent adapter (`--extension`, `--provider`, `--model`) | Harbor source / docs |
| Providers in pool | Anthropic + OpenAI-family models (see economics file) | World configuration |

## Scenario index (incidents)

| ID | Title (public) | Failure locus (public hint only) |
|---|---|---|
| `SCENARIO_01` | Warm Session, Cold Bill | Cost anomaly after a “cheap” switch |
| `SCENARIO_02` | The Plan That Vanished Mid-Turn | Quality/retry spike after a model change |
| `SCENARIO_03` | Floor That Did Not Hold | Sensitive-path run on a below-floor model |

## MCP handoff (when Sim Hours is available)

1. Connect MCP or upload an author zip built from `interim/world/`
2. Import & check → record admit dates in `interim/ADMISSION.md`
3. Play each incident (human + baseline) → fill `interim/PLAYS.md`
4. Submit in Sim Hours + commit the Week 1 repo link

## Evidence discipline

World files distinguish:

- **Verified** — cited docs or inspected source.
- **Observed** — produced by local experiments in this repository (named files).
- **Copperline convention** — operational fiction consistent with the challenge (owners, dashboard names, ticket IDs). Not claimed as Pi product features.
- **Inference** — reasonable operational conclusion, labeled as such.

Do not treat Copperline conventions as provider or Pi documentation.
