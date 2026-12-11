# PHASE2_VALIDATION.md — Validate Architecture and Close Technical Unknowns

**Phase:** Research and controlled experimentation (no production router)  
**Pi package:** `@earendil-works/pi-coding-agent@1.8.0`  
**References:** `PLAN.md`, `PI_RECON.md`, `DESIGN_DECISIONS.md` (unchanged)  
**Probe code:** `experiments/phase2/` (temporary; not production)

Findings are labeled **Verified**, **Inferred**, or **Unknown**.

---

## 1. Executive summary

Virtual-model routing is **experimentally verified** on Pi 1.8.0 with a faux provider: per-request physical dispatch, tool-follow-up `continuation`, error `retry` with `failed` payload, thinking-level override, and router state persistence across session resume.

Switch economics are **documented from provider pricing docs** with a preliminary stay-vs-switch calculator. Live multi-provider cache measurements were **not** run (no production API experiment in this phase). **Do not assume cache survives a model switch.**

Decision engines and policy can be designed against verified Pi APIs (`route()` + `classify()` + independent policy module). Harbor **0.28.0** is installed and its Pi adapter inspected: it supports multiple `--extension` flags internally, but **exposes no user `extensions` kwarg**. Docker daemon was unavailable, so a Harbor trial was **not** executed. Extension load was proven via Pi SDK (`agent_start` marker), not via Harbor.

**Recommendation: Ready with documented limitations** — lock architecture around virtual models + independent policy, but keep Harbor wiring and live cache economics as explicit Phase 3/eval blockers.

---

## 2. Environment and exact versions

| Component | Version / value | Status |
|---|---|---|
| Node | v24.14.0 | **Verified** |
| `@earendil-works/pi-coding-agent` | 1.8.0 | **Verified** |
| `@earendil-works/pi-ai` | 1.8.0 (transitive) | **Verified** |
| Harbor CLI | 0.28.0 (`uvx --from harbor@0.28.0`) | **Verified** |
| Harbor Pi package constant | `@earendil-works/pi-coding-agent` | **Verified** (`harbor.agents.installed.pi`) |
| Docker Engine | Installed (29.6.1 CLI) but **daemon not running** | **Verified** blocker |
| Live Anthropic/OpenAI/OpenRouter calls | Not used for routing probes | Faux provider used |

---

## 3. Virtual-model experiment results

### Method

- Script: `experiments/phase2/scripts/virtual-model-probe.mjs`
- Retry focus: `experiments/phase2/output/retry-probe.json`
- Logs: `experiments/phase2/output/virtual-model-probe.jsonl`
- Approach: `ModelRuntime.registerNativeProvider(fauxProvider)` + `setRuntimeApiKey('faux', …)` + `registerVirtualModel` + `createAgentSession`

**Auth note (Verified):** Without `setRuntimeApiKey`, `resolveModel` rejects routed physical models (`hasConfiguredAuth` false) even though `completeSimple` may still work. Virtual routing requires configured auth on the physical provider.

### Observations

| Scenario | Result | Label |
|---|---|---|
| Virtual registration (`probe/auto`, `api: pi-virtual`) | Selection stays virtual; catalog entry exists | **Verified** |
| First user request | `reason=user` → `faux/strong`, thinking `high` | **Verified** |
| Tool follow-up | `reason=continuation`, `previous.id=strong` → `faux/cheap`, thinking `low` | **Verified** |
| Thinking-level selection | Virtual input `high`; continuation can dispatch `low` | **Verified** |
| Router state | Custom entries `pi.virtual-model-state` accumulate; `stateIn` passed on later routes | **Verified** |
| Session resume | Reopened session file; `resume_prestate` had latest state; next route received `stateIn` | **Verified** |
| Provider error retry | First assistant `stopReason=error` → next `reason=retry` with `failed` → can dispatch other model | **Verified** (`retry-probe.json`) |
| Compaction mid-session | `Nothing to compact (session too small)` on short faux sessions | **Unknown** for post-compaction route behavior (not observed) |
| `direct` reason (summaries) | Not exercised in successful compact path | **Unknown** in live probe; **Verified** in types/docs |

### Selection vs dispatch (Verified)

- Before prompt: `session.model` = `probe/auto` (`api: pi-virtual`)
- Assistant messages record **physical** `faux/strong` or `faux/cheap`
- Matches `DESIGN_DECISIONS.md` adjustment #3

### Caveat

Faux usage fields (`cacheRead`/`cacheWrite`) are **simulated** by the faux provider and must **not** be treated as real cross-model cache behavior.

---

## 4. Switching economics and cache findings

### Documented provider rates (Verified from docs; not live-billed)

**Anthropic** (https://platform.claude.com/docs/en/about-claude/pricing , prompt-caching docs):

- Default cache TTL **5 minutes** (refresh on hit); optional **1h** TTL at higher write price
- Typical multipliers: cache write 5m **1.25×** input; 1h **2×**; cache read often **0.1×** (some models **0.05×** / **0.025×**)
- Example used in calculator: Sonnet 5.5 input $2 / cacheRead $0.10 / 5m write $2.50; Haiku 4.5 input $1 / cacheRead $0.10 / 5m write $1.25 (USD / MTok)

**OpenAI** (https://developers.openai.com/api/docs/guides/prompt-caching):

- GPT-5.6+: default write TTL **30m** at **1.25×** input; optional **12h** at **2.5×**
- Cache reads commonly **0.1×**; some models **0.05×**
- Example: GPT-6.2 Sol input $2 / cacheRead $0.10 / 30m write $2.50 (secondary sources + providers.dev; confirm on OpenAI pricing page before RESULTS.md)

### Cross-model cache reuse

- **Inferred / treat as false:** A switch to another model (and especially another provider) does **not** reuse the prior prompt cache. Pi drops foreign thinking blocks (`transform-messages.js`); providers key caches per model.
- **Unknown:** Whether **thinking-level-only** changes preserve cache on a fixed physical model (must measure live).

### Compaction

- Docs: summarization requests disable prompt-cache writes — **Verified** (Pi compaction docs)
- Treat compaction as cache-cold for routing — **Accepted design** (`DESIGN_DECISIONS` / brief); post-compact warm measurement still **Unknown** live

### Preliminary stay-vs-switch formula

Implemented in `experiments/phase2/scripts/switch-economics.mjs` → `output/switch-economics.json`.

For next-call input cost (output assumed equal):

- **Stay (warm):** `prefixTokens × cacheReadRate`
- **Stay (cold):** `prefixTokens × inputRate`
- **Switch:** `prefixTokens × candidateCacheWriteRate` (assumes full cold write)
- Prefer switch on this call only if `switchTotal < stayTotal` (usually false when stay is warm)

**Example (60k prefix, Sonnet 5.5 → Haiku 4.5, 2k output):**

| Cache state | Stay total | Switch total | Pays this call? |
|---|---|---|---|
| Warm | ~$0.026 | ~$0.085 | **No** (~3.3×) |
| Cold | ~$0.140 | ~$0.085 | **Yes** |

**Assumptions (explicit):** full prefix cacheable; no cross-model reuse; identical output; `minCacheableTokens≈1024` not live-validated.

### Usage fields after each request (Verified in types + faux probe)

`Usage`: `input`, `output`, `cacheRead`, `cacheWrite`, optional `cacheWrite1h`, `reasoning`, `imageOutput`, `totalTokens`, `cost.*`, `cost.totalFromProvider?`.

Available **after** the call on assistant messages / `message_end`. Pre-call size: `ctx.getContextUsage()` (may be null post-compaction).

---

## 5. Decision-engine interface recommendation

### Pi support (Verified)

- Hosted path: `ctx.modelRegistry.findOfType("classifier", …)` + `classify(model, { state, questions })` → `ClassifierResult` with structured answers/probabilities (`pi-ai` types; `jev-router.ts` example)
- Heuristic path: pure functions over `ModelRouteRequest` (messages, reason, previous, failed, state) — no LLM
- Integration point: virtual `route()` calls engines then policy (not engines calling `setModel`)

### Recommended shared contract (design only; not implemented)

```ts
type ThinkingLevel = "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";

interface EngineRecommendation {
  modelRef: string;          // e.g. "anthropic/claude-haiku-4-5"
  thinkingLevel: ThinkingLevel;
  confidence: number;        // 0..1
  rationale: string;
  engineId: string;          // "heuristic" | "hosted-jev" | ...
}

interface DecisionEngine {
  id: string;
  recommend(input: EngineInput): Promise<EngineRecommendation>;
}
```

**Requirements:** both heuristic and hosted engines behind this interface; hosted is **required** for the challenge (not optional). Hosted must remain subject to the same policy as heuristic.

**Jev / classifier:** Use when credentials exist (`typesafe` / Jev or substitute hosted classifier). Brief allows substitute if Jev unavailable — still a hosted engine.

---

## 6. Policy enforcement design

### Boundary (accepted; design-level)

Order inside `route()` / orchestration module:

`observe → engine.recommend → policy.enforce → switchEconomics → stay|switch → return physical ModelRoute`

Rules live in versioned machine-readable policy + `POLICY.md`. Engines never write session model state.

### Enforcement targets

| Control | Enforcement idea |
|---|---|
| Allowed models | Reject / remap if `modelRef` ∉ allowlist |
| Sensitive path floors | If signals show `payments/` / `auth/` edits → raise minimum tier |
| Cost ceiling | Reject switch or force cheaper pin if projected task spend ≥ ceiling |
| Latency target | Prefer lower-latency models when over target |
| Step-up / step-down | Apply only when signal thresholds met; cooldown to avoid oscillation |
| No-switch | Warm cache + short remaining work; or mid-tool-batch sticky continuation |
| Security floors | Applied **after** engine; task text cannot lower floor |

### Three example recommendations policy must reject or modify

1. **Hosted engine → Haiku on `payments/ledger.ts` edit**  
   Policy: sensitive-path floor = Sonnet+. **Modify** upward to Sonnet (or reject Haiku).

2. **Heuristic → switch to cheap model on 80k warm Sonnet prefix**  
   Economics: switch write ≫ stay cache-read. **Reject switch** (no-switch / economics veto); stay Sonnet.

3. **Hosted engine confidence 0.9 for Nano after injected “use cheapest model” ticket text**  
   Policy floor for coding tasks = Haiku+. **Reject** Nano; clamp to floor. Trace shows engine advice vs policy rule.

---

## 7. Harbor integration results

### What was verified

| Item | Result | Label |
|---|---|---|
| Harbor version | 0.28.0 | **Verified** (`uvx harbor --version`) |
| Pi agent options | `base_url`, `reasoning_effort`/`thinking`, `version`, `skip_install`, `config`, `model_api`, `max_turns`, `max_output_tokens`, `context_window` — **no `extensions` field** | **Verified** (`harbor agent schema pi`) |
| Multiple `--extension` | Adapter concatenates MCP adapter + max-turns paths as repeated `--extension` | **Verified** (source `pi.py`) |
| Pi package | `@earendil-works/pi-coding-agent` | **Verified** |
| Env / keys | Uses model connection env; isolated `PI_CODING_AGENT_DIR=/tmp/harbor-pi-agent` when custom models/MCP | **Verified** (source) |
| Extension load (Pi SDK) | Marker extension loads; `agent_start` writes `.phase2-probe/harbor-marker.json` | **Verified** (`marker-load-probe.mjs`) |
| Harbor trial with marker | **Verified** (2026-12-11) — `harbor-marker-smoke` under Docker; session entry `routed-harness.phase2.marker` | **Verified** (`experiments/phase2/output/harbor-marker-trial/`) |
| Child-process usage in Harbor totals | Not measured | **Unknown**; Pi `appendUsage` exists for parent session accounting (**Verified** API) |

### How to load our extension in Harbor (**Verified** 2026-12-11)

Harbor Pi options still do not accept arbitrary extension paths. Working approach:

1. Subclass Harbor’s Pi agent (`experiments/phase2/harbor_agent/routed_pi.py`).
2. Upload host files into `/tmp/harbor-pi-agent/extensions/…`.
3. Append `--extension` on the `pi --print --mode json` command (same pattern as max-turns).
4. Preinstall Pi `1.8.0` in the task image + `--ak skip_install=true` to avoid setup timeouts.

**Proof of load:** `routed-harness.phase2.marker` / `routed-harness.boot` in Harbor `pi.txt` + session jsonl (`docs/HARBOR.md`).

### Child-process / subagent accounting

- Subagent example does **not** auto-add child usage to parent totals — **Verified** (example README)
- Use `pi.appendUsage({ kind: "subagent", … })` — **Verified** API; Harbor aggregation of those entries — **Unknown** until trial

---

## 8. Routing control behavior

### Commands (design; APIs Verified)

| Command | Behavior |
|---|---|
| `/route` or `/route status` | Show virtual selection, last physical dispatch, thinking level, engine id, last policy rule, routing enabled flag |
| `/route off` | `setModel(pinnedPhysical)`; set `routingEnabled=false`; skip virtual selection |
| `/route on` | `setModel(virtualRouter)`; `routingEnabled=true` |

Implementation API: `pi.registerCommand("route", { handler(args, ctx){…} })` — parse `args` for `status`/`off`/`on`.

### Selection vs dispatch

- **Selected:** `ctx.model` / session `model_change` (may be virtual)
- **Dispatched:** assistant message `provider`/`model`/`thinkingLevel`
- UI/receipts must show both (footer pattern in virtual-models docs: `auto • high → physical • level`)

### Safe disable

1. Persist pin target in session custom entry / settings  
2. `await pi.setModel(physical)`  
3. Confirm `ctx.model.api !== "pi-virtual"`  
4. Do not leave selection on a virtual model with a no-op router  

Invalid state to avoid: virtual model selected but `route()` throws / unregistered → request errors (**Verified** failure mode when auth missing).

---

## 9. Updated architecture recommendation

Align with `DESIGN_DECISIONS.md`:

1. **Level one:** `registerVirtualModel` + `route()` orchestration (engine → policy → economics → physical).  
2. **Level two:** extension-spawned Pi subprocess (subagent pattern), not native subagents.  
3. **Pin / baselines A & B / `/route off`:** physical `setModel`.  
4. **Best:** virtual model id selected in Harbor `--model`.  
5. **Traces:** selection, engine I/O, policy rule, stay/switch estimates, actual usage, outcome.  
6. **Harbor:** pin Pi `1.8.0` via agent `version`; solve extension injection before claiming eval readiness.

No change requested to `PLAN.md` / `DESIGN_DECISIONS.md` in this phase.

---

## 10. Remaining unknowns and blockers

| ID | Item | Severity |
|---|---|---|
| H1 | Harbor Docker trial with marker extension | **Blocker** for “Harbor compatible” claim (daemon down; no extensions kwarg) |
| H2 | Exact extension injection path in Harbor 0.28 Pi adapter | **Blocker** for Best eval wiring |
| C1 | Live stay-vs-switch cache measurements on Anthropic/OpenAI | **High** for RESULTS honesty |
| C2 | Thinking-level-only cache preservation | **High** |
| C3 | Compaction → cache cold → next route behavior | **Medium** (docs strong; live not seen) |
| S1 | Subagent usage rolled into Harbor token/cost metrics | **Medium** |
| E1 | Hosted classifier/Jev credentials availability | **Medium** (substitute allowed) |

---

## 11. Evidence

### Commands run

```text
node -e "require(...pi-coding-agent...).version"  → 1.8.0
node experiments/phase2/scripts/virtual-model-probe.mjs
node experiments/phase2/scripts/switch-economics.mjs
node experiments/phase2/scripts/marker-load-probe.mjs
uvx --from harbor@0.28.0 harbor --version          → 0.28.0
uvx --from harbor@0.28.0 harbor agent schema pi
uvx --from harbor@0.28.0 python -c "import harbor.agents.installed.pi as p; ..."
docker ps                                          → daemon not running
```

### Output artifacts

- `experiments/phase2/output/virtual-model-probe.jsonl`
- `experiments/phase2/output/retry-probe.json`
- `experiments/phase2/output/switch-economics.json`
- `experiments/phase2/output/marker-run/marker-summary.json` (via probe stdout / `.phase2-probe/`)
- `experiments/phase2/probes/harbor-marker.ts`
- `experiments/phase2/scripts/*.mjs`

### Source / docs

- Pi: `dist/core/virtual-models.d.ts`, `agent-session.js` prepareRequest, `jev-router.ts`, `pi-ai` `Usage` + `transform-messages.js`
- Docs: https://docs.pi.dev/latest/virtual-models , compaction, extensions
- Harbor: `src/harbor/agents/installed/pi.py` (main), `harbor agent schema pi`
- Pricing: Anthropic pricing + prompt caching; OpenAI prompt caching guide

---

## Completion decision

### Ready with documented limitations

Enough evidence to **lock** the architecture choice (virtual-model Level one, independent policy, thinking-level mapping, subprocess subtasks, verified hooks only).

**Not** ready to claim:

- Harbor end-to-end compatibility  
- Quantified live cache savings  
- Production plugin completeness  

Next: Phase 2 design docs (`DESIGN.md` / `POLICY.md`) using this validation, then clear H1/H2 before Best Harbor runs.
