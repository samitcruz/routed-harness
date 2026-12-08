# PI_RECON.md — Technical Reconnaissance of Pi Coding Agent

Research only. No routing plugin was implemented. Findings are labeled **Verified**, **Inferred**, or **Unknown**.

---

## 1. Executive Summary

Pi (`@earendil-works/pi-coding-agent@1.8.0`) is a minimal coding-agent harness with a first-class **extension system** and a built-in **virtual model** routing API. For The Routed Harness, the most important discovery is that **per-request model + thinking-level routing already exists** via `pi.registerVirtualModel()`, with session-persisted router state, and is demonstrated by the shipped `jev-router.ts` example.

Extensions can also call `pi.setModel()` / `pi.setThinkingLevel()`, register tools and slash commands, observe compaction and usage, and spawn independent Pi processes for subtasks (extension-level, not native). Harbor already runs Pi non-interactively with `--extension`, `--provider`, `--model`, and session logs — so a router plugin can be evaluated there once wired through Harbor’s extension flags or agent config dir.

**Feasibility verdict:** The proposed routing architecture is **feasible** with Pi’s extension APIs. Prefer `registerVirtualModel` for call-by-call routing; use a separate policy layer in our code; use the subagent example pattern for fresh-context subtasks; use `registerCommand` for `/route`.

---

## 2. Pi Version and Environment

| Item | Value | Status |
|---|---|---|
| Package | `@earendil-works/pi-coding-agent` | **Verified** (npm + local install) |
| Inspected version | `1.8.0` (matches npm `latest` at inspection time) | **Verified** |
| Node requirement | `>=22.19.0` | **Verified** (`package.json` engines) |
| CLI binary | `pi` → `dist/bundle/cli.js` | **Verified** |
| Source repository | https://github.com/earendil-works/pi (`packages/coding-agent`) | **Verified** |
| Related packages (same version) | `@earendil-works/pi-ai`, `pi-agent-core`, `pi-tui`, `pi-mcp`, `pi-schema`, `pi-codemode` | **Verified** |
| Official docs | https://docs.pi.dev/latest/ (Extensions, Virtual Models, Compaction, Models, RPC, Settings, Packages) | **Verified** |
| Local install path | `node_modules/@earendil-works/pi-coding-agent/` | **Verified** |

**How obtained:** `npm install @earendil-works/pi-coding-agent@1.8.0` into this workspace (package was not previously installed).

**Note:** README states Pi “skips features like sub-agents and plan mode” by design; those are extension examples, not core product features. **Verified** (`README.md` lines 15–19).

---

## 3. Extension Architecture

### Loading and initialization — **Verified**

1. Extension is a TypeScript/JS module exporting `default function (pi: ExtensionAPI)` (sync or async).
2. Loaded via **jiti** (no compile step required).
3. Discovery locations (`loader.js`):
   - Project: `<cwd>/.pi/extensions/`
   - Global: `~/.pi/agent/extensions/` (or `PI_CODING_AGENT_DIR/extensions`)
   - CLI: `--extension` / `-e` (path, npm package, or git)
   - Packages: `pi` field in `package.json` / conventional `extensions/` dirs
4. Async factory is awaited before `session_start`, `resources_discover`, and queued `registerProvider` flush.
5. Do **not** start background resources in the factory; defer to `session_start` and clean up in `session_shutdown`.

Sources: https://docs.pi.dev/latest/extensions ; `dist/core/extensions/loader.js`; `dist/core/extensions/types.d.ts`.

### Configuration mechanisms — **Verified**

| Mechanism | Role |
|---|---|
| `~/.pi/agent/settings.json` / `.pi/settings.json` | Defaults: model, thinking, compaction, packages, enabled models |
| `models.json` | Custom/provider models, costs, thinking maps |
| Env vars / `/login` | Provider credentials |
| CLI flags | `--provider`, `--model`, `--thinking`, `--extension`, `--models`, `--print`, mode `text`/`json`/`rpc`, `--agent-dir` / `PI_CODING_AGENT_DIR` |
| Extension `registerFlag` | Custom CLI flags for the extension |

Sources: `dist/cli/args.d.ts`; https://docs.pi.dev/latest/settings ; Harbor adapter uses `PI_CODING_AGENT_DIR`.

### Models and providers — **Verified**

- Catalog lives in `ModelRuntime` / `ModelRegistry`.
- Extensions: `pi.registerProvider()`, `ctx.modelRegistry.find()`, `getAvailable()`, `streamSimple()`, `classify()`.
- **Virtual models** (`api: "pi-virtual"`) are selectable catalog entries that never hit a provider until `route()` returns a physical model.

### Sessions and history — **Verified**

- Sessions are JSONL trees of entries (messages, model changes, thinking changes, compaction, custom entries).
- `ctx.sessionManager`: `getEntries()`, `getBranch()`, `buildContextEntries()`, `buildSessionProjection()`, `getSessionId()`, etc.
- Compaction rewrites the projected context (summary + kept recent entries); raw history remains in the tree.

---

## 4. Lifecycle and Hooks

Handlers may be `async`. Patterns: notification (return ignored), in-place mutation, chained transform, gate, actionable boundary, last-override. **Verified** (docs + `types.d.ts`).

### Session / process lifecycle

| Hook | Trigger | Arguments (key fields) | Return / modify | Async | Limitations |
|---|---|---|---|---|---|
| `project_trust` | Before trusting project configs | trust decision context | Can influence trust | Yes | User/global/`-e` only; not project-local exts |
| `resources_discover` | After `session_start` | `reason` | Extra skill/prompt/theme paths | Yes | — |
| `session_start` | Session start/load/reload | `reason`: startup\|reload\|new\|resume\|fork; `previousSessionFile?` | Notification | Yes | Init model-dependent state here (restore does not fire `model_select`) |
| `session_info_changed` | `/name` or `setSessionName` | name fields | Notification | Yes | — |
| `session_before_switch` | `/new`, `/resume` | target session | Can cancel | Yes | After success: shutdown → reload → start |
| `session_before_fork` | `/fork`, `/clone` | fork target | Can cancel | Yes | Same reload pattern |
| `session_before_compact` | Manual/threshold/overflow compact | preparation, `reason`, `willRetry` | Cancel or custom compaction | Yes | Can supply summary/usage |
| `session_compact` | Compact succeeded | `compactionEntry`, `reason`, `willRetry` | Notification | Yes | Treat as cache reset for routing |
| `session_compact_failed` | Compact failed/aborted | `reason`, `error?`, `aborted`, `willRetry`, `fromExtension` | Notification | Yes | — |
| `session_before_tree` / `session_tree` | `/tree` navigation | tree op | Can cancel/customize | Yes | Branch summarization |
| `session_shutdown` | Quit/reload/new/resume/fork | `reason`, `targetSessionFile?` | Notification | Yes | Clean session-scoped resources |

### Agent / turn / message / tool

| Hook | Trigger | Arguments | Return / modify | Async | Limitations |
|---|---|---|---|---|---|
| `before_agent_start` | Before agent run | system prompt options, etc. | Mutate prompt/tools; can force full prompt (cache miss) | Yes | Prefer section patches over full replace |
| `agent_start` | Run begins | — | Notification | Yes | — |
| `agent_end` | Low-level run ends | — | Notification | Yes | **Not** final idle; retries/compaction may continue |
| `agent_before_settle` | Final actionable boundary | `entries`, `continue`, `context`, `outcome` | Append entries; request continuation | Yes | — |
| `agent_settled` | Truly idle | `aborted` | Notification | Yes | Use for receipts / end-of-task |
| `turn_start` / `turn_end` | Each turn | turn index; `turn_end` has message + toolResults | `turn_end` can append/continue | Yes | — |
| `message_start` / `message_update` / `message_end` | Message lifecycle | `message`; update has stream event | `message_end` can transform (chained) | Yes | Usage on assistant `message.usage` after end |
| `tool_call` | Before tool exec | tool name, input | `block?`, mutate `input` | Yes | Parallel tools: siblings may not be in session yet |
| `tool_result` | After tool | content/details/usage | Partial patch | Yes | Nested model usage can be attached |
| `tool_execution_start` / `_update` / `_end` | Execution progress | toolCallId, args, result | Notification | Yes | — |
| `input` | User/RPC/extension input | text, images, source | Transform/gate | Yes | — |
| `user_bash` | `!` / `!!` bash | command | Replace ops or result | Yes | Gate |

### Provider request path (per LLM HTTP call)

Order — **Verified** (docs):

1. `context` — can replace conversation messages  
2. `context_with_system` — full transcript including system  
3. `before_provider_headers` — mutate headers in place  
4. `before_provider_request` — inspect/replace provider payload  
5. `after_provider_response` — status/headers (incl. errors/retries)  
6. `provider_stream_event` + message stream events  

| Hook | Trigger | Return | Limitations |
|---|---|---|---|
| `context` | Before LLM call | `{ messages? }` chained | Prompt/tools owned by Pi unless changed elsewhere |
| `context_with_system` | Same | `{ messages? }` chained | Editing near front → cache miss |
| `before_provider_headers` | After headers assembled | mutate `headers` (`null` deletes) | Retries reuse headers; hook not re-fired |
| `before_provider_request` | Right before send | new payload or `undefined` | Every changed byte near front can miss cache |
| `after_provider_response` | HTTP response received | Notification | Before stream consumed |
| `cache_warming_decision` | Before cache-warm refresh | `{ action? }` last override wins | Idle cache warming, not agent turns |

### Model / thinking selection events

| Hook | Trigger | Arguments | Notes |
|---|---|---|---|
| `model_select` | `/model`, Ctrl+P, `pi.setModel()` | `model`, `previousModel`, `source`: set\|cycle\|restore | Docs: restore may not fire in some paths; prefer `session_start` + `ctx.model` |
| `thinking_level_select` | Thinking change / clamp | `level`, `previousLevel` | Fires when level changes or is clamped on model switch |

**There is no separate “after_llm_call” hook beyond `message_end` / `agent_end` / usage on the assistant message.** Use those. **Verified.**

---

## 5. Model Selection and Switching

### How a model is represented — **Verified**

From `@earendil-works/pi-ai`: a `Model` includes `provider`, `id`, `api`, `name`, `reasoning`, `cost` (input/output/cacheRead/cacheWrite), `contextWindow`, `maxTokens`, optional `thinkingLevelMap`, etc.

### Accessing the current model — **Verified**

- `ctx.model` in extension handlers  
- Session records `model_change` entries; assistant messages record **physical** `provider`/`model`/`thinkingLevel`  
- `ctx.scopedModels` for `--models` / `enabledModels` scope  
- `ctx.modelRegistry.getAvailable()` / `find(provider, id)`

### Programmatic change — **Verified**

```typescript
const model = ctx.modelRegistry.find("anthropic", "claude-sonnet-4-5");
const ok = await pi.setModel(model); // false / throws if no auth (API returns Promise<boolean>; AgentSession throws)
pi.setThinkingLevel("high"); // clamped to model capabilities
```

`AgentSession.setModel` updates `this.agent.state.model` immediately, appends `model_change`, adjusts thinking, emits `model_select`. **Verified** (`agent-session.js` ~2149–2166).

### Does a mid-session change affect the next LLM call? — **Inferred** (strong)

`prepareRequest` reads `this.agent.state.model` for each request. After `setModel`, the next prepare uses the new selection. **Experiment required** to confirm behavior if `setModel` is called mid-turn (e.g. from `tool_result`) vs only between turns.

### Per-call routing without changing selection — **Verified** (preferred)

`pi.registerVirtualModel({ provider, id, name, thinkingLevels?, route(request, ctx) })`:

- Selection stays on the virtual model (`ctx.model` = virtual).
- **Every** request (user / continuation / retry / direct) runs `route()` before dispatch.
- Returns `{ model: physicalModel, thinkingLevel, state? }`.
- State stored as custom entry `pi.virtual-model-state` on the session branch; survives compaction and tree nav.
- Docs: https://docs.pi.dev/latest/virtual-models  
- Example: `examples/extensions/jev-router.ts`  
- Implementation: `dist/core/virtual-models.d.ts`, `agent-session.js` `_installAgentRequestProjection` (~505–557), `model-runtime.js` `resolveModel` (~747–771)

**This is the primary API for call-by-call routing.**

### Restart / new session required? — **Verified**

No. Model changes and virtual routing apply within the same session. Session switch (`/new`, `/resume`) reloads extensions.

### Query availability — **Verified**

`ctx.modelRegistry` + auth checks; `setModel` fails without credentials for the provider.

---

## 6. Reasoning Effort

Pi’s term is **thinking level**, not “effort.”

| Level | Notes |
|---|---|
| `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max` | `xhigh`/`max` only when model map exposes them |

**APIs — Verified:**

- Extension: `pi.getThinkingLevel()`, `pi.setThinkingLevel(level)`
- Event: `thinking_level_select`
- Virtual router: return `thinkingLevel` from `route()`; virtual level is an **input** to the router and need not equal the physical level
- RPC: `set_thinking_level`, `get_available_thinking_levels`
- Settings: `defaultThinkingLevel`, `modelThinkingLevels`, `thinkingBudgets`, `thinkingLevelMap` on models

**Does changing thinking keep the prompt cache?** — **Unknown** (provider-dependent). Docs note commercial routers often prefer effort changes over model switches because model switches rebuild cache. Must verify per provider via logs (`cacheRead` / `cacheWrite` on `Usage`).

---

## 7. Token Usage and Cost

### Per-call usage — **Verified** (`pi-ai` `Usage`)

```ts
interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  cacheWrite1h?: number;   // Anthropic split
  reasoning?: number;      // subset of output when reported
  imageOutput?: number;
  totalTokens: number;
  cost: {
    input: number; output: number; cacheRead: number; cacheWrite: number;
    total: number;
    totalFromProvider?: boolean; // billed vs catalog estimate
  };
}
```

Available on assistant messages after the call (`message.usage`), surfaced in `message_end` / `message_update`. Session totals via usage aggregation (`usage-totals.d.ts`); `pi.appendUsage()` for subagent/external usage.

### Pricing source — **Verified**

- Model catalog `cost` fields drive estimates (`calculateCost`).
- Some gateways (e.g. OpenRouter) can set `cost.totalFromProvider`.
- **Extension must still implement stay-vs-switch estimates using prefix size + cache warmth + price sheet** — Pi does not expose a “cost of switching models” helper. Pi *does* expose `cache_warming_decision` with `warmCost` / `missCost` for idle warming — useful analogy, not a switch estimator.

### Before vs after request — **Verified**

| When | What |
|---|---|
| Before | `ctx.getContextUsage()` → `{ tokens, contextWindow, percent }` (tokens may be `null` right after compaction) |
| After | Provider-reported `usage` on assistant message; compare to pre-switch estimate |

---

## 8. Context and Compaction

### History access — **Verified**

- `ctx.sessionManager.buildSessionProjection()` / `buildContextEntries()`
- `context` / `context_with_system` hooks receive messages before send
- Virtual `route(request)` receives `messages` including system

### Compaction — **Verified**

- Triggers: threshold (`contextTokens > contextWindow - reserveTokens`), `/compact`, overflow recovery
- Events: `session_before_compact`, `session_compact`, `session_compact_failed`
- Settings: `compaction.enabled`, `reserveTokens` (default 16384), `keepRecentTokens` (default 20000), `modelOverrides`
- Summary requests **disable prompt-cache writes** (docs: Compaction Reference)
- **For routing: treat compaction as a cache reset** (brief requirement; docs support cache-write disable on summary)

### Switching models vs thinking blocks — **Verified**

`pi-ai` `transform-messages.js`:

> Thinking from another model is dropped. Signatures and encrypted reasoning are only valid for the model that produced them…

Same-model thinking (incl. redacted/signed) is kept; cross-model `thoughtSignature` on tool calls is stripped. Text content is kept. **This matches the brief’s “Pi drops another model’s thinking blocks after a switch.”**

### Prompt size estimation without owning context — **Verified / Inferred**

- Use `ctx.getContextUsage().tokens` when non-null.
- After compaction, tokens may be null until next response — **Verified** (`ContextUsage` comments).
- Do **not** rewrite requests outside subtask specs if we want to leave Pi’s context management alone (`before_provider_request` / `context` can break cache). Prefer virtual routing + observation hooks.

---

## 9. Tools and Subtasks

### Custom tools — **Verified**

`pi.registerTool({ name, description, parameters, execute, ... })`. Tools can call `ctx.modelRegistry.streamSimple()` / `complete()` for nested LLM calls. `executeTool()` runs other tools through the same hooks. `tool_result` can attach nested `usage`.

### Agent loop — **Verified**

User/extension message → agent start → LLM call → optional tool calls → results → continuation LLM calls → settle. Virtual routing runs inside `prepareRequest` for each LLM request while a virtual model is selected.

### Native subagents? — **Verified: No**

README: Pi skips built-in sub-agents. Extension example `examples/extensions/subagent/` spawns a **separate `pi` subprocess** with isolated context, agent markdown specs, and returns results to the parent tool. Child usage is **not** auto-added to parent totals (example README); use `pi.appendUsage()`.

### Fresh context + written spec — **Verified** (extension-level)

Subagent agents are markdown + YAML frontmatter (system prompt = spec). Parent passes a `task` string. This is the intended pattern for “sub-task with written spec instead of full history.”

### Returning results — **Verified**

Tool `execute` return content goes to the parent model as a tool result; parallel/chain modes supported in the example.

---

## 10. Commands and User Controls

### Registration — **Verified**

```typescript
pi.registerCommand("route", {
  description: "Show routing status and recent decisions",
  handler: async (args, ctx) => {
    // args is the string after /route
    // e.g. "/route off" → args === "off"
    ctx.ui.notify("...", "info");
  },
});
```

Also: `registerShortcut`, `getCommands()`, UI helpers (`notify`, `select`, `confirm`, `setStatus`, `setWidget`).

### Feasibility of required UX — **Inferred** (APIs exist)

| Need | Approach |
|---|---|
| `/route` | `registerCommand("route", …)` — parse args for status |
| `/route off` | Same command: pin physical model via `setModel`, disable virtual routing (unregister or switch selection off virtual model) |
| Show model / thinking / policy | Command handler reads `ctx.model`, `ctx.thinkingLevel`, policy file; optional footer via `setStatus` |
| Receipt at task end | `agent_settled` / `agent_end` + session usage totals |
| Decision records | `appendEntry` / external JSONL from hooks |

**Limitation:** In Harbor `--print` / json mode, TUI dialogs may be limited (`ctx.hasUI`, `ctx.mode`). Prefer file/trace output for eval runs. **Unknown** exact UI availability under Harbor’s flags — experiment.

---

## 11. Harbor Compatibility

Sources: Harbor `src/harbor/agents/installed/pi.py` (fetched from GitHub); Pi CLI args; NVIDIA Dynamo Harbor+Pi docs.

| Capability | Status | Evidence |
|---|---|---|
| Non-interactive Pi | **Verified** | Harbor runs Pi with print/stdin prompt; modes `text`/`json`/`rpc` in `args.d.ts` |
| Extensions in Harbor | **Verified** | Adapter appends `--extension <path>` (max-turns, MCP adapter) |
| Custom models / endpoint | **Verified** | Writes `models.json` under `PI_CODING_AGENT_DIR=/tmp/harbor-pi-agent` |
| Provider/model CLI | **Verified** | `--provider`, `--model` |
| Env credentials | **Verified** | Adapter copies provider env; Anthropic OAuth special-case |
| Session / trajectory capture | **Verified** | Sessions under logs `pi/sessions`; trajectory.json; token accounting from sessions |
| Our router extension in Harbor | **Inferred** | Should work if we add another `--extension` path or install into agent dir / package — **must confirm** how Harbor exposes extra agent kwargs/cli flags |
| Package rename history | **Verified** | Harbor still knows legacy `@mariozechner/pi-coding-agent`; current `@earendil-works/pi-coding-agent` |

**Practical requirement:** Pin Pi **1.8.0** (or whatever Harbor adapter version we choose) in DESIGN.md; prove plugin loaded via a trace line / custom entry in a Harbor run (brief requirement).

---

## 12. Practical Experiments

| # | Verifies | How | Expected evidence | Deps / cost |
|---|---|---|---|---|
| 1 | Extension loads | `pi -e ./probe.ts` with `session_start` → write marker file | Marker file + no load error | Free |
| 2 | Custom command | Register `/probe`; invoke interactively or RPC | Handler runs; `getCommands()` lists it | Free |
| 3 | Custom tool | Register tool; ask model to call it | `tool_execution_*` events / tool result | Small API cost |
| 4 | `setModel` mid-session → next call | Extension command switches model; send follow-up | Next assistant message `provider`/`model` fields; `model_select` log | Small |
| 5 | `setThinkingLevel` | Command sets level; next call | `thinkingLevel` on assistant message; provider payload | Small |
| 6 | Usage after response | Hook `message_end`; log `message.usage` | Non-zero input/output; cache fields when warm | Small |
| 7 | Thinking drop on switch | Call model A (thinking on), switch to B, continue | `transform-messages` behavior: no foreign thinking in B’s request (log `before_provider_request` / provider-payload example) | Small–medium |
| 8 | Compaction hooks | Fill context or `/compact`; listen compact events | `session_before_compact` → `session_compact`; `getContextUsage().tokens === null` briefly | Medium tokens |
| 9 | Subagent fresh session | Load `examples/extensions/subagent`; run scout task | Separate process; parent gets tool result; child session file | Medium |
| 10 | Virtual model per-call route | Minimal `registerVirtualModel` alternating two models | Each assistant message shows alternating physical models; state entry `pi.virtual-model-state` | Small |
| 11 | Switch cost vs stay | Same prefix: stay vs switch; compare `cacheRead`/`cacheWrite` | Switch shows cacheWrite-heavy first call | Medium |
| 12 | Harbor load proof | Harbor trial with `--extension` router stub that appends custom entry | Entry present in session JSONL under Harbor logs | Docker + Harbor setup |

---

## 13. Architecture Implications for Routed Harness

1. **Primary routing mechanism:** Implement Best configuration as a **virtual model** (e.g. `routed/auto`) whose `route()` consults engines + policy. This gives per-call and continuation-aware routing without fighting Pi’s selection model. Mirror patterns from `jev-router.ts`, but add cache pricing and multi-engine policy.

2. **Policy separation:** Keep POLICY.md-backed rules in our code; `route()` only *suggests* via engines then applies floors. Engines swap behind one interface; at least one non-LLM engine.

3. **Two routing levels:**
   - **In-session:** virtual `route()` on each LLM request (`user` / `continuation` / `retry`).
   - **Sub-task:** fork of `examples/extensions/subagent` with a written spec; parent stays on current model; child can pin model via CLI `--model`.

4. **Switch economics:** Before returning a different physical model from `route()`, estimate stay vs switch using `getContextUsage()`, last-call timestamp vs provider cache TTL, and catalog/`models.json` prices. Log estimate; after `message_end`, log actual `usage`.

5. **Compaction:** On `session_compact`, mark cache cold; prefer switches then.

6. **Do not** casually use `context` / `before_provider_request` to rewrite prefixes — cache integrity. Assemble context only for subtask specs.

7. **UX:** `/route`, `/route off` (select pinned physical model / disable virtual), receipts on `agent_settled`, JSONL traces via `appendEntry` or sidecar files.

8. **A/B baselines:** Harbor `--model` pin strongest vs cheapest; Best selects virtual model.

9. **Jev:** Optional hosted engine via `ctx.modelRegistry.classify` / findOfType classifier — same as example; not required if unavailable (brief allows substitute).

---

## 14. Unknowns and Risks

| Item | Label | Why it matters |
|---|---|---|
| Exact Harbor flag/kwargs to inject our extension beside max-turns | **Unknown** | Blocks eval wiring |
| Whether thinking-level-only change preserves provider cache | **Unknown** | Core “when does a switch pay?” question |
| Mid-turn `setModel` vs only `route()` safety | **Unknown** | Prefer virtual route; still test |
| Provider cache TTL accuracy vs our clock | **Unknown** | Bad estimates → false savings |
| `getContextUsage().tokens` fidelity vs billed tokens | **Inferred** heuristic | Estimates may drift; must explain in RESULTS |
| Subagent child cost attribution in Harbor metrics | **Unknown** | May undercount Best cost unless `appendUsage` + RESULTS methodology |
| Version skew: docs.pi.dev “latest” vs npm 1.8.0 | **Inferred** aligned | Re-check if Harbor pins older Pi |
| Prompt injection moving LLM engines | **Verified** risk in brief | Policy floors must be code-enforced after engine advice |

---

## 15. Source References

### Installed package (primary)

- `node_modules/@earendil-works/pi-coding-agent/package.json` — name/version/engines/bin  
- `dist/core/extensions/types.d.ts` — `ExtensionAPI`, all `on(...)` events, `setModel`, `setThinkingLevel`, `registerCommand`, `registerTool`, `registerVirtualModel`  
- `dist/core/extensions/loader.js` — discovery paths  
- `dist/core/virtual-models.d.ts` — `ModelRouteRequest`, reasons, state entry type  
- `dist/core/model-runtime.js` — `resolveModel` (~747–771)  
- `dist/core/agent-session.js` — `setModel` (~2149), virtual `prepareRequest` (~505–557)  
- `dist/core/cache-warmer.d.ts` — `cache_warming_decision`  
- `dist/core/usage-totals.d.ts` — session usage aggregation  
- `dist/cli/args.d.ts` — CLI surface  
- `examples/extensions/jev-router.ts` — production-shaped virtual router  
- `examples/extensions/subagent/` — isolated subprocess subtasks  
- `examples/extensions/commands.ts`, `model-status.ts`, `provider-payload.ts`

### Sibling package

- `node_modules/@earendil-works/pi-ai/dist/types.d.ts` — `Usage` (~303–337)  
- `node_modules/@earendil-works/pi-ai/dist/api/transform-messages.js` (~91–119) — drop foreign thinking

### Documentation

- https://docs.pi.dev/latest/extensions  
- https://docs.pi.dev/latest/virtual-models  
- https://docs.pi.dev/latest/compaction  
- https://docs.pi.dev/latest/models  
- https://docs.pi.dev/latest/settings  
- https://docs.pi.dev/latest/rpc-commands  
- https://docs.pi.dev/latest/packages  

### Harbor

- https://github.com/harbor-framework/harbor/blob/main/src/harbor/agents/installed/pi.py  

### Upstream

- https://github.com/earendil-works/pi (`packages/coding-agent`)

---

## Closing Assessment

### Five most important findings

1. **`registerVirtualModel` is the native per-call router** — selection stays virtual; each LLM request is dispatched to a physical model + thinking level with optional persisted state (`jev-router.ts` + virtual-models docs).  
2. **Thinking blocks from other models are dropped** in `transform-messages.js`; switches lose reasoning continuity and typically bust prompt cache.  
3. **Full usage accounting exists post-call** (`Usage` with cacheRead/cacheWrite/reasoning/cost); pre-call size via `getContextUsage()`; switch-cost math is **our** job.  
4. **Compaction is observable and cache-relevant** (`session_*_compact` + docs: summary disables cache writes) — treat as cheap/necessary switch points.  
5. **Subagents are extension-spawned Pi processes**, not core — suitable for fresh-context subtasks with written specs; Harbor already supports `--extension` for Pi trials.

### Three biggest technical risks

1. **Cache-unaware routing looks cheap and bills expensive** — a warm-prefix switch can cost more than staying (brief’s 5× example); must price before `route()` returns a new model.  
2. **Harbor integration gaps** — pinning Pi version, injecting our extension, and attributing subagent tokens into RESULTS may be non-trivial.  
3. **Engine/policy bypass or entanglement** — LLM engines can be prompt-injected; floors must be enforced in code after advice, with traces proving which policy rule fired.

### Experiments that must complete before implementation

1. Virtual model route → confirm physical model on next assistant message + state entry persistence.  
2. Stay vs switch on a warm session → measure actual `cacheRead`/`cacheWrite`.  
3. Thinking-level-only change → cache behavior.  
4. Compaction event → `getContextUsage` null/reset behavior.  
5. Minimal Harbor run with a stub `--extension` that writes a detectable session entry.  
6. Subagent spawn → parent result + usage attribution path.

### Feasibility recommendation

**Yes — feasible.** Build the Routed Harness primarily on **`pi.registerVirtualModel` + policy module + JSONL traces + `/route` commands**, with subtask isolation from the **subagent example**, and evaluate via Harbor’s Pi adapter using pinned `@earendil-works/pi-coding-agent@1.8.0` (or the Harbor-pinned version once confirmed). Avoid reinventing per-call routing with only `setModel` unless experiments show a specific need.
