# Operations

Copperline is a fictional **payments** company. Agent platform ops below support engineers shipping and evaluating code changes on payments-related services (auth, ledger, checkout) via Pi + Harbor—not card-network production traffic.

## Observability surfaces

| Kind | Name / path | Owner | Notes |
|---|---|---|---|
| Metrics dashboard | `cost.copperline.internal` | Cost | Nightly rollups; pages on cost/pass spikes |
| Traces | `traces/<task_id>.jsonl` | Routing | One JSONL object per Best decision |
| Logs | Harbor `pi/sessions/*.jsonl` | Platform | Messages, model changes, compaction, usage |
| Alerts | `#agent-cost`, `#agent-quality` | Platform on-call | Threshold + ticket bridges |
| CI | `harbor-best-nightly`, A/B jobs | Eval | Pass/fail + receipts |
| Status / override | `/route`, `/route off` | Routing | Human visibility |

## Configurations

Copperline evaluates three pinned configurations on the same task ids (challenge requirement):

| Config | Selection | Routing |
|---|---|---|
| **A** | Strongest pool model, default thinking | Off (pinned physical) |
| **B** | Cheapest pool model | Off (pinned physical) |
| **Best** | Virtual model `copperline/auto` | On (engines + policy + economics) |

Operators disable Best routing with `/route off` (pins a physical model). Status and recent decisions: `/route`.

## CI and Harbor workflow

1. Install pinned Pi into the agent environment.
2. Install/load the Routed Harness extension (Harbor `--extension` and/or `PI_CODING_AGENT_DIR`).
3. Run Harbor trials against SWE-rebench task ids (Docker, ≥4 GB RAM typical).
4. Collect: test result, provider-reported usage, session JSONL, plugin decision records, Best receipt.
5. Publish aggregates to the cost dashboard nightly; page on threshold breach.

**Verified:** Harbor’s Pi adapter supports non-interactive runs, `--extension`, `--provider`, `--model`, and session capture under logs. Exact kwargs for injecting a *custom* router beside Harbor’s built-in extensions remain an integration detail under active validation (see `SOURCES.md`).

## Cost dashboard (Copperline)

Dashboard `cost.copperline.internal` rolls up per task and per configuration:

- Passed tasks / total
- Cost per passed task (USD at price sheets used for billing)
- Split: cached input, uncached input, cache write, output
- Cache hit rate ≈ `cacheRead / (cacheRead + uncachedInput + cacheWrite)` (definition owned by Cost)
- Median latency per LLM call
- Wall-clock per task
- Switch count (from plugin traces; 0 for A/B)

**Important:** Dashboard cost follows **provider-reported usage × Copperline price tables**. If the plugin’s stay/switch *estimate* disagrees with billed usage, the dashboard still shows the bill. Investigators must compare `traces/` estimates to session `usage` fields.

## Decision records (traces)

Each Best routing decision writes one JSONL object (Copperline convention / challenge requirement):

- Engine name, inputs, output (candidate model, thinking, confidence, reason)
- Policy rule id that fired (or `none` / `bypass` if that ever appears — treat as incident)
- Stay estimate and switch estimate (token-equivalents or USD)
- Dispatched physical model + thinking level
- Actual usage after the call (when available)
- Task id / session id / outcome linkage

## Troubleshooting starting points

| Symptom | Start here |
|---|---|
| Bill higher after “savings” switch | Decision record stay vs switch; next call `cacheWrite` |
| Quality drop right after a switch | Session assistant `provider`/`model` sequence; thinking content before/after |
| Cheap model on sensitive work | Trace policy rule; engine-only fields; policy file version in receipt |
| Null context size then odd estimate | Compaction entries; `getContextUsage` null window |
| Best matches B unexpectedly | Confirm virtual model selected; plugin loaded marker |

## Unsafe operational habits (world knowledge)

These look productive and often make incidents worse:

- Flipping Best to B globally because “routing is expensive” without reading cache-write share.
- Editing `before_provider_request` to “fix” prefixes (risks universal cache miss).
- Asking the hosted engine to “also enforce policy” in natural language instead of checking the policy module.
- Treating dashboard “cache hit rate” alone as proof the switch was cheap (writes can dominate one call).
