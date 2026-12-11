# System Map

## Components

```text
Engineer / CI / Harbor
        |
        v
+------------------+     settings, models.json, POLICY
|  Pi Coding Agent | <----------------------------------+
|  (harness)       |                                    |
+--------+---------+                                    |
         | loads                                        |
         v                                              |
+------------------+     /route, receipts, JSONL traces |
| Routed Harness   | -----------------------------------+
| Plugin (virtual  |
| model + engines  |
| + policy)        |
+--------+---------+
         | physical model + thinking level per request
         v
+------------------+
| Provider APIs    |  Anthropic / OpenAI (and optional gateway)
| Prompt caches    |
+--------+---------+
         |
         v
 usage (input, output, cacheRead, cacheWrite, cost)
         |
         +--> Pi session JSONL
         +--> plugin decision records (traces/)
         +--> Harbor trajectory / token accounting
         +--> Copperline cost dashboard (aggregates billed usage)
```

## Request path (Level-one routing)

Order operators should assume for the Best configuration (Copperline convention aligned with `DESIGN_DECISIONS.md`):

1. Pi prepares an LLM request (system, tools, history projection).
2. If selection is the virtual model, Pi calls plugin `route(request, ctx)`.
3. Plugin **observes** session signals (prefix size, last physical model, compaction flags, tool failures, cache warmth estimate).
4. **Decision engine** (heuristic or hosted) returns a candidate model + thinking level + reason. Engines do not dispatch.
5. **Policy enforcement** applies floors, ceilings, sensitive-path tiers, step-up/down and no-switch rules.
6. **Switch economics** compares stay vs switch using prefix size, cache state, and price sheets.
7. Plugin returns `{ model, thinkingLevel, state? }` to Pi.
8. Pi dispatches to the physical provider. Assistant messages record the **physical** model.
9. On `message_end`, plugin records actual usage vs pre-switch estimates.

**Verified Pi behavior:** virtual selection stays on the virtual model; each request is dispatched to a physical model; assistant messages name the physical model ([Pi Virtual Models](https://docs.pi.dev/latest/virtual-models)).

## Level-two routing (subtasks)

Pi has **no native subagents** (Pi README). Copperline’s pattern: plugin-spawned `pi` subprocess with a written markdown/YAML spec and fresh context (official extension example pattern). Parent remains on its current model; child may pin via CLI. Child usage is not auto-rolled into parent totals unless the plugin calls `appendUsage`.

## What Pi owns vs what the plugin owns

| Concern | Owner |
|---|---|
| System prompt, tool list, history projection, compaction | Pi |
| Dropping incompatible thinking blocks on model change | Pi (`pi-ai` message transform) |
| Virtual `route()` invocation timing | Pi |
| Engine recommendation | Plugin |
| Policy floors / ceilings | Plugin (must be independent of engines) |
| Stay/switch cost estimate | Plugin |
| `/route` and `/route off` | Plugin |
| Decision JSONL + end-of-task receipt | Plugin |
| Provider billing fields | Provider (surfaced through Pi `Usage`) |

## Data the investigator can look at

| Store | Typical location (Copperline) | Contains |
|---|---|---|
| Session JSONL | Harbor logs `pi/sessions/` or local agent dir sessions | Messages, model changes, compaction entries, custom entries |
| Decision records | `traces/*.jsonl` | Engine I/O, policy rule, stay/switch estimates, dispatch, actual usage |
| Cost dashboard | `cost.copperline.internal` | Per-task cached input / uncached input / output / cache write |
| Harbor trajectory | trial `trajectory.json` + token accounting | Pass/fail, wall clock, aggregated tokens |
| Policy file | repo `policy/policy.yaml` + `POLICY.md` | Versioned floors and rules |
| Alerting | Ops Slack `#agent-cost` / `#agent-quality` | Threshold breaches |

## Compaction and cache (routing-relevant)

- Compaction replaces projected context with a summary + recent kept entries ([Pi Compaction](https://docs.pi.dev/latest/compaction)).
- Summarization requests **disable prompt-cache writes** (same docs).
- After compaction, `ctx.getContextUsage().tokens` may be `null` until the next LLM response (**Verified** in Pi `ContextUsage` type comments).
- Copperline routing convention: treat compaction as **cache cold** for economics until a new warm prefix is proven by usage.
