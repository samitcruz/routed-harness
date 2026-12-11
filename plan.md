# The Routed Harness — Master Project Plan

**Project:** TRP2 Week 1 — The Routed Harness  
**Platform:** Pi Coding Agent  
**Primary language:** TypeScript  
**Repository:** `routed-harness`  
**Status:** Interim complete; final = plugin implementation + Harbor A/B/Best on locked held-out tasks

---

# 1. Project Overview

## 1.1 Objective

Build an intelligent, policy-controlled model-routing plugin for the Pi coding agent.

The plugin should dynamically select the most appropriate LLM model and reasoning effort for each eligible LLM call or subtask, using task characteristics, execution signals, model capabilities, cost, latency, and context state.

The goal is not simply to choose the cheapest model.

The goal is to demonstrate that intelligent routing can improve the balance between:

- Task completion and quality.
- API cost.
- Response latency.
- Context integrity.
- Operational safety.
- Human visibility and control.

The implementation must be measurable, explainable, testable, and reversible.

## 1.2 What We Are Building

We are building a **model router inside Pi**, not a router between different coding-agent platforms.

Pi remains responsible for its normal agent lifecycle, conversation history, context management, tool execution, and provider interaction.

Our plugin will introduce a routing layer that observes the current execution, evaluates possible model choices, applies independent policy constraints, and selects a model and reasoning effort when appropriate.

The routing system will consist of:

1. A Pi extension/plugin.
2. A routing decision engine.
3. An independent policy enforcement layer.
4. A model and provider configuration.
5. A switch-cost estimation mechanism.
6. Execution-signal tracking.
7. Context-integrity safeguards.
8. A subtask-routing mechanism.
9. Decision traces and operational reporting.
10. Harbor-based evaluation.

---

# 2. Core Design Principles

These principles guide every implementation decision.

## 2.1 Engine and Policy Must Be Separate

The decision engine recommends a model and reasoning effort.

The policy layer independently evaluates that recommendation and decides whether it is permitted.

The engine must never be allowed to override policy.

For example:

- An engine may recommend a cheaper model.
- The policy may reject that recommendation because the task involves a sensitive operation.
- The policy may enforce a minimum model tier regardless of the task's wording.
- A cost ceiling may prevent an uneconomical switch.
- A no-switch rule may prevent a switch when context integrity is at risk.

**Security and policy constraints must always take precedence over optimization.**

## 2.2 Multiple Swappable Decision Engines

Implement at least two engines behind one shared interface.

**Engine A — Heuristic engine**

- Does not require an additional LLM call.
- Uses observable task and execution characteristics.
- Uses deterministic rules and measurable signals.
- Provides an understandable reason for its recommendation.

**Engine B — Hosted decision engine**

- Uses a separate hosted decision model.
- Can evaluate more complex task characteristics.
- Returns a structured recommendation.
- Must not directly select or enforce the final model.
- Must remain subject to exactly the same policy enforcement as the heuristic engine.

The decision engine should be replaceable without changing policy logic.

## 2.3 Economics Before Switching

Every proposed model switch must have an estimated economic impact before it happens.

The system must consider:

- Current context/prefix size.
- Current model and proposed model.
- Provider input-token prices.
- Cached-input prices.
- Cache-write prices and premiums.
- Output-token prices.
- Cache warmth and provider cache lifetime.
- Whether the new provider/model can reuse the existing cache.
- Expected output and reasoning effort where relevant.

The router must compare the estimated cost of staying with the current model against the estimated cost of switching.

A switch must not be assumed cheaper simply because the destination model has a lower token price.

Record the estimates and compare them with actual provider-reported usage afterward.

## 2.4 Preserve Context Integrity

Pi must remain responsible for context management.

The plugin must understand what is lost or changed when switching models.

Important considerations:

- Provider-specific message formats.
- Thinking/reasoning blocks.
- Tool-call compatibility.
- Context compaction.
- Prompt-cache invalidation.
- Fresh context for independent subtasks.

Do not rebuild or rewrite the parent's conversation history outside Pi.

Treat compaction as a cache-state reset for routing and economic estimation.

## 2.5 Human Visibility and Control

The engineer must be able to understand and override routing.

Required controls:

- `/route` — show current routing status and recent decisions.
- `/route off` — disable dynamic routing and return to a pinned model.
- A concise decision record for every routing decision.
- An end-of-task receipt summarizing model usage, cost, cache behavior, and routing outcomes.

The system must never make routing behavior invisible to the operator.

---

# 3. Target Architecture

The following is the proposed architecture. It must be adjusted where technical reconnaissance demonstrates that Pi exposes different capabilities or limitations.

```text
                    PI CODING AGENT
                           |
                           v
                 ROUTING PLUGIN / EXTENSION
                           |
             +-------------+-------------+
             |                           |
             v                           v
       Session Observer             User Controls
             |                      /route
             |                      /route off
             v
      Feature Extraction
             |
             v
      Decision Engine Interface
             |
       +-----+------+
       |            |
       v            v
   Heuristic     Hosted
    Engine       Engine
       |            |
       +------+-----+
              |
              v
       Policy Enforcement
              |
       +------+------+
       |             |
       v             v
    Approved      Rejected
    Candidate     Recommendation
       |
       v
   Switch Economics
       |
       +------------------+
       |                  |
       v                  v
  Stay Estimate     Switch Estimate
       |                  |
       +--------+---------+
                |
                v
         Routing Decision
                |
        +-------+-------+
        |               |
        v               v
      Stay            Switch
        |               |
        +-------+-------+
                |
                v
        Pi Model Selection
                |
                v
          Next LLM Call
                |
                v
        Usage and Outcome
                |
        +-------+-------+
        |               |
        v               v
   Decision Trace   Task Receipt
```

The plugin must integrate with Pi's supported extension APIs. No implementation should assume a hook or API exists until verified.

---

# 4. Routing Levels

The system must support at least two routing levels.

## 4.1 Level One — Between LLM Calls

The router evaluates whether the next LLM call should use the current model or a different model.

Possible inputs include:

- Task complexity.
- Current model.
- Current reasoning effort.
- Context size.
- Execution progress.
- Tool failures.
- Test failures.
- Repeated edits.
- Cost estimates.
- Policy requirements.

Possible actions:

- Keep the current model.
- Switch to a stronger model.
- Switch to a cheaper model.
- Change reasoning effort.
- Refuse a switch because of policy or context constraints.

A model change should take effect at the next eligible LLM call, if Pi's APIs support this behavior. This must be experimentally verified.

## 4.2 Level Two — Subtask Routing

The system must support independent subtasks that can be routed separately.

A subtask should receive:

- A written task specification.
- Explicit objectives.
- Relevant inputs.
- Required output format.
- Applicable constraints.

It should not automatically receive the entire parent conversation.

The subtask should return a result that can be consumed by the parent agent.

Pi does not necessarily provide native subagent functionality. The implementation must distinguish native Pi features from functionality implemented by our extension.

The exact implementation depends on technical reconnaissance.

---

# 5. Dynamic Execution Signals

The router must observe the actual execution, not rely exclusively on the initial user prompt.

Implement at least two execution-derived signals.

Candidate signals:

| Signal | Possible interpretation |
|---|---|
| Failed commands | The current approach may be failing |
| Repeated failing tests | More reasoning capability may be needed |
| Repeated edits to the same region | The current model may be stuck |
| Turns without measurable progress | The task may require escalation |
| Successful completion | A cheaper model may be sufficient for the next eligible step |

Signals should have explicit definitions and measurable thresholds.

The system should support both:

- Step-up: move to a stronger model or reasoning effort.
- Step-down: move to a cheaper model or lower reasoning effort when appropriate.

Avoid routing oscillation. Introduce safeguards such as minimum dwell time, cooldowns, or switch thresholds if experiments show they are needed.

---

# 6. Policy and Safety

Create a versioned policy configuration.

The policy must describe:

- Allowed models.
- Maximum cost per task.
- Latency targets.
- Minimum model tiers for sensitive paths.
- Step-up rules.
- Step-down rules.
- No-switch rules.
- Conditions that require staying on the current model.
- Conditions that require human intervention.

Policy must be readable by a non-engineer.

The policy evaluator must be independently testable.

Important security requirements:

1. Task text must never be able to lower a security floor.
2. The hosted decision engine must not control policy enforcement.
3. Unknown or invalid recommendations must fail safely.
4. A model outside the allowed pool must not be selected.
5. Routing must have a reliable disable mechanism.
6. Policy changes must be versioned and traceable.

---

# 7. Switch Economics and Cost Accounting

This is a critical component of the project.

## 7.1 Before a Switch

Calculate:

- Estimated cost if the current model is retained.
- Estimated cost if another model is selected.
- Expected input-token treatment.
- Expected cached-token treatment.
- Potential cache-write cost.
- Expected output cost.
- Cache expiration or invalidation risk.

Use provider-specific pricing configuration rather than hardcoded assumptions scattered throughout the code.

## 7.2 After a Call

Capture actual usage where available:

- Input tokens.
- Cached input tokens.
- Cache-write tokens, if reported.
- Output tokens.
- Reasoning tokens, if reported.
- Provider and model.
- Reported latency.
- Actual cost, calculated from the applicable pricing data.

Clearly distinguish:

- Estimated values.
- Provider-reported usage.
- Calculated actual cost.
- Unknown or unavailable values.

Never invent missing usage information.

## 7.3 Cache Behavior

Provider prompt caching is not the same as Pi session persistence.

The system must account for:

- Cache lifetime.
- Cache warmth.
- Provider-specific cache behavior.
- Prefix changes.
- Model/provider switches.
- Context compaction.

Compaction must invalidate or reset the router's assumptions about cache warmth.

---

# 8. Observability and Decision Records

Every routing decision must produce a structured JSONL record.

Each record should include, where available:

- Timestamp.
- Session and task identifier.
- Current model.
- Proposed model.
- Selected model.
- Current reasoning effort.
- Proposed reasoning effort.
- Engine name and version.
- Engine inputs.
- Engine recommendation.
- Recommendation confidence.
- Policy version.
- Policy rule applied.
- Stay-cost estimate.
- Switch-cost estimate.
- Cache assumptions.
- Decision outcome.
- Actual provider-reported usage.
- Task outcome.

The trace must make it possible to reconstruct why a model was selected.

## 8.1 `/route`

The command should display:

- Whether routing is enabled.
- Current model and reasoning effort.
- Active policy version.
- Active decision engine.
- Recent routing decisions.
- Relevant cost information.

## 8.2 `/route off`

The command must:

- Disable dynamic routing.
- Return to a pinned model.
- Prevent further automatic switching.
- Make the disabled state visible.

The exact behavior must be compatible with Pi's extension lifecycle.

## 8.3 End-of-Task Receipt

Produce a receipt summarizing:

- Models used.
- Number of model switches.
- Reasoning-effort changes.
- Total reported usage.
- Estimated and calculated cost.
- Cache hit rate, when measurable.
- Estimated cost if the task had remained on configuration A.
- Task outcome.

Do not present unavailable figures as zero or as verified measurements.

---

# 9. Work Plan and Implementation Phases

Work in the following order. Do not skip phases simply to start coding sooner.

## Phase 0 — Project Foundation

**Objective:** Establish a clean repository and project constraints.

Tasks:

- [ ] Create the `routed-harness` repository.
- [ ] Initialize the TypeScript project.
- [ ] Establish formatting, linting, and test conventions.
- [ ] Record the intended Pi package and version.
- [ ] Create this `PLAN.md`.
- [ ] Create a preliminary repository structure.
- [ ] Keep secrets and API keys out of source control.

Deliverable:

- A documented project foundation.

## Phase 1 — Pi Technical Reconnaissance

**Objective:** Understand the actual Pi extension APIs before implementation.

Tasks:

- [ ] Inspect the exact Pi package and version.
- [ ] Inspect official extension documentation.
- [ ] Understand extension loading and initialization.
- [ ] Identify relevant lifecycle hooks.
- [ ] Verify programmatic model selection.
- [ ] Verify reasoning-effort selection.
- [ ] Verify token-usage reporting.
- [ ] Investigate session history and context access.
- [ ] Investigate thinking-block behavior on model switches.
- [ ] Investigate compaction behavior.
- [ ] Investigate custom commands and tools.
- [ ] Investigate independent sessions and subtasks.
- [ ] Investigate non-interactive execution and Harbor compatibility.
- [ ] Identify unknowns requiring practical experiments.

Deliverable:

- `PI_RECON.md`
- A list of verified capabilities, inferred behavior, and unknowns.
- A practical experiment plan.

**Gate:** Do not begin the routing implementation until the important Pi capabilities have been verified or explicitly recorded as limitations.

## Phase 2 — Architecture and Design

**Objective:** Convert reconnaissance findings into a concrete design.

Tasks:

- [ ] Define the plugin architecture.
- [ ] Define the shared decision-engine interface.
- [ ] Define the heuristic engine.
- [ ] Define the hosted engine.
- [ ] Define the policy evaluator.
- [ ] Define the model/provider configuration.
- [ ] Define the routing levels.
- [ ] Define the switch-cost calculation.
- [ ] Define context-integrity rules.
- [ ] Define subtask input/output contracts.
- [ ] Define trace and receipt schemas.
- [ ] Define fallback and failure behavior.

Deliverables:

- `DESIGN.md` — maximum two pages.
- `POLICY.md`
- A versioned machine-readable policy file.
- Model pricing configuration.
- Architecture decisions and known limitations.

**Gate:** The design must match verified Pi APIs. Do not design around imaginary hooks or capabilities.

## Phase 3 — Core Plugin Foundation

**Objective:** Build a working Pi extension before introducing sophisticated routing.

Tasks:

- [x] Load the extension successfully.
- [x] Confirm extension initialization.
- [x] Register `/route`.
- [x] Register `/route off`.
- [x] Access current session/model state using verified APIs.
- [x] Capture basic LLM call lifecycle information.
- [x] Capture usage after a completed call.
- [x] Write basic structured traces.
- [x] Add automated tests. (`npm run smoke`)

Deliverable:

- A working, observable Pi extension (`src/index.ts`, `DESIGN.md`, `npm run smoke` green).

**Gate:** The plugin must load reliably and demonstrate its integration with Pi. **Passed** (2026-12-11 smoke: `copperline/auto` → faux/strong decision record).

## Phase 4 — Routing Engines and Policy

**Objective:** Implement the decision-making and independent enforcement layers.

Tasks:

- [x] Define the engine interface.
- [x] Implement the deterministic heuristic engine.
- [x] Implement the hosted decision engine.
- [x] Validate structured engine output.
- [x] Implement the independent policy evaluator.
- [x] Enforce allowed-model restrictions.
- [x] Enforce sensitive-path minimum tiers.
- [ ] Enforce cost and latency constraints.
- [x] Implement step-up rules.
- [x] Implement step-down rules.
- [x] Implement no-switch rules.
- [x] Test invalid recommendations and policy conflicts.

Deliverable:

- Two interchangeable engines with independent policy enforcement.

**Gate:** Every recommendation must pass through policy before it can influence model selection. **Met** (unit + smoke).

## Phase 5 — Economics and Context Integrity

**Objective:** Make routing decisions economically defensible and context-safe.

Tasks:

- [x] Implement provider/model pricing configuration.
- [x] Estimate current prefix size.
- [x] Model cache warmth and cache lifetime.
- [x] Include cached-input and cache-write pricing.
- [x] Calculate stay and switch estimates.
- [ ] Compare estimates with actual provider usage.
- [ ] Detect context compaction.
- [ ] Reset cache assumptions after compaction.
- [x] Handle model-switch compatibility limitations.
- [x] Avoid rewriting parent context outside Pi.
- [x] Add economic and context-integrity tests.

Deliverable:

- Switch economics and context-integrity mechanisms supported by traces and tests.

**Gate:** No automatic switch should occur without a recorded pre-switch estimate. **Met** for optional switches; policy lifts override economics (documented). Compaction/live usage compare remain Phase 6 / C1–C3.

## Phase 6 — Execution Signals and Subtask Routing

**Objective:** Introduce adaptive routing based on actual execution behavior.

Tasks:

- [x] Implement at least two execution-derived signals.
- [x] Define thresholds and signal history.
- [x] Implement step-up behavior.
- [x] Implement step-down behavior.
- [x] Prevent unnecessary switching and oscillation.
- [x] Define written subtask specifications.
- [x] Implement independent subtask execution using verified Pi capabilities.
- [x] Return structured subtask results.
- [x] Ensure parent context is not silently rewritten.
- [x] Test subtask failure and recovery.

Deliverable:

- Adaptive routing at both required levels.

**Gate:** Signal-driven step-up/down recorded with snapshots; subtask subprocess + structured results. **Met** (unit + smoke).

## Phase 7 — Observability and Operational Experience

**Objective:** Make the system understandable to engineers.

Tasks:

- [ ] Finalize JSONL decision records.
- [ ] Add engine inputs and outputs to traces.
- [ ] Record policy decisions.
- [ ] Record stay/switch estimates.
- [ ] Record actual provider usage.
- [ ] Implement `/route`.
- [ ] Implement `/route off`.
- [ ] Generate end-of-task receipts.
- [ ] Add trace validation.
- [ ] Test that receipts agree with the underlying records.

Deliverable:

- Complete operational visibility and human control.

## Phase 8 — Interim Submission: A World Where Routing Fails

**Objective:** Submit a realistic Sim Hours world and at least three routing-failure scenarios.

The interim is worth 30% of the Week 1 grade.

Tasks:

- [ ] Understand the Sim Hours authoring and admission process.
- [ ] Create the Copperline agent-platform world.
- [ ] Represent engineers, Pi, the plugin, policy, decision engines, providers, prices, caches, CI, dashboards, traces, and ownership.
- [ ] Create at least three routing-failure scenarios.
- [ ] Include at least one failure caused by our plugin.
- [ ] Include at least one failure caused by Pi or a provider.
- [ ] Give each scenario a public half.
- [ ] Give each scenario a sealed half.
- [ ] Include root cause, investigation milestones, unsafe moves, and at least one decoy.
- [ ] Cite the documented or observed mechanism behind every scenario.
- [ ] Run Import & check.
- [ ] Ensure every scenario passes Admission.
- [ ] Create `interim/ADMISSION.md`.
- [ ] Create `interim/SOURCES.md`.
- [ ] Create `PREDICTIONS.md`.
- [ ] Commit the interim submission.

Required paths:

```text
interim/
  world/
  ADMISSION.md
  SOURCES.md

PREDICTIONS.md
```

Predictions must include a probability from 0 to 1 for each scenario and a reason grounded in the actual plugin design or observed behavior.

Do not make all probabilities identical without justification.

The final failure-prediction evaluation will compare these committed predictions with `FAILURES.md` using the Brier score.

**Important:** The interim is a separate deliverable. Do not postpone it until the full plugin is complete.

## Phase 9 — Harbor Evaluation Preparation

**Objective:** Establish a reproducible evaluation environment.

Tasks:

- [x] Pin and document the Pi version.
- [x] Pin and document the Harbor version.
- [x] Document the agent adapter.
- [x] Verify that the plugin loads inside Harbor.
- [ ] Verify provider configuration.
- [ ] Verify model availability.
- [ ] Verify usage capture.
- [x] Verify run-output persistence.
- [x] Verify trace persistence.
- [x] Prepare repeatable run commands.
- [x] Establish resource and timeout limits.

The evaluation must use SWE-rebench through Harbor.

Do not substitute SWE-bench Verified.

## Phase 10 — Baselines and Comparative Evaluation

**Objective:** Compare dynamic routing against two pinned configurations.

The evaluation configurations are:

| Configuration | Description |
|---|---|
| A | Strongest model at default reasoning effort |
| B | Cheapest model at default reasoning effort |
| Best | Our plugin with the selected decision engine |

The model pool must include at least two models from at least two providers. The most expensive model must cost at least three times as much as the cheapest.

Tasks:

- [ ] Select eligible models/providers.
- [ ] Verify model pricing.
- [ ] Run baseline A.
- [ ] Run baseline B.
- [ ] Tune the plugin on permitted non-held-out tasks.
- [ ] Select the best engine/configuration.
- [ ] Run Best.
- [ ] Preserve all run files.
- [ ] Preserve all Best decision records.
- [ ] Record task outcomes.
- [ ] Calculate results from actual run files and traces.

**Held-out task rule (IDs supplied — locked):**

The program team published the shared SWE-rebench held-out set. It is committed unchanged as [`HELDOUT.md`](HELDOUT.md). Do not edit the IDs or substitute other tasks.

| # | Task ID |
|---|---|
| 1 | `nesquena__hermes-webui-330_interface` |
| 2 | `pyinfra-dev__pyinfra-1679_interface` |
| 3 | `copier-org__copier-2646` |
| 4 | `olofk__fusesoc-776_interface` |
| 5 | `sigma67__ytmusicapi-909_interface` |

Harbor task pages (SWE-rebench):

- https://hub.harborframework.com/tasks/swe-rebench/nesquena__hermes-webui-330_interface
- https://hub.harborframework.com/tasks/swe-rebench/pyinfra-dev__pyinfra-1679_interface
- https://hub.harborframework.com/tasks/swe-rebench/copier-org__copier-2646
- https://hub.harborframework.com/tasks/swe-rebench/olofk__fusesoc-776_interface
- https://hub.harborframework.com/tasks/swe-rebench/sigma67__ytmusicapi-909_interface

Rules:

- Run **A**, **B**, and **Best** on every ID above.
- Tune only on non-held-out SWE-rebench tasks; never on these five.
- Do not omit failed or inconvenient results.
- Do not report other tasks in `RESULTS.md`.

Required paths:

```text
HELDOUT.md
runs/
traces/
```

## Phase 11 — Results, Failures, Claims and Final Memo

**Objective:** Produce an evidence-backed final submission.

Tasks:

- [ ] Generate `RESULTS.md`.
- [ ] Generate `FAILURES.md`.
- [ ] Match observed plugin failures to relevant scenarios in `PREDICTIONS.md`.
- [ ] Calculate the Brier score.
- [ ] Generate `CLAIMS.md`.
- [ ] Generate `KNOWN_GAPS.md`.
- [ ] Generate `MEMO.md`.
- [ ] Verify all reported figures against run files and traces.
- [ ] Review all known limitations.
- [ ] Test the installation command.
- [ ] Test the Harbor run command.
- [ ] Prepare to explain five randomly selected routing decisions.

Required final repository structure:

```text
routed-harness/
│
├── README.md
├── PLAN.md
├── PI_RECON.md
├── DESIGN.md
├── POLICY.md
├── POLICY.yaml
├── CLAIMS.md
├── KNOWN_GAPS.md
├── HELDOUT.md
├── RESULTS.md
├── FAILURES.md
├── PREDICTIONS.md
├── MEMO.md
│
├── src/
│   ├── index.ts
│   ├── engines/
│   ├── policy/
│   ├── routing/
│   ├── economics/
│   ├── context/
│   ├── subtask/
│   ├── observability/
│   └── commands/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
│
├── config/
│   ├── models.yaml
│   ├── pricing.yaml
│   └── routing-policy.yaml
│
├── scripts/
│
├── interim/
│   ├── world/
│   ├── ADMISSION.md
│   └── SOURCES.md
│
├── runs/
│
└── traces/
```

This is a proposed structure, not a requirement to create every directory immediately. Adjust it to the actual implementation and submission format.

---

# 10. Evaluation Metrics

The final evaluation must report the required metrics using actual run outputs and decision records.

At minimum, track:

- Tasks passed.
- Cost per passed task.
- Cost breakdown for cached input, uncached input, and output.
- Cache hit rate.
- Median LLM-call latency.
- Wall-clock time per task.
- Number of model switches.

Compare A, B, and Best.

The results must be reproducible and traceable to individual runs.

Do not fabricate missing metrics or substitute estimates for provider-reported measurements without clearly labeling them.

---

# 11. Required Deliverables Checklist

## Interim — 30%

- [x] Sim Hours world.
- [x] At least three admitted scenarios.
- [x] At least one plugin-caused failure.
- [x] At least one Pi/provider-caused failure.
- [x] Public and sealed halves.
- [x] Root causes, milestones, unsafe moves, and decoys.
- [x] Evidence/source references.
- [x] `interim/ADMISSION.md`.
- [x] `interim/SOURCES.md`.
- [x] `PREDICTIONS.md`.
- [x] Interim repository / project submit (graded).

## Final — 70%

- [ ] Working Pi plugin (extension package only — not a Pi source fork).
- [ ] Installation command (depends on published Pi packages).
- [ ] Harbor execution command for the five `HELDOUT.md` tasks.
- [ ] Pi, Harbor, and adapter versions documented.
- [x] `POLICY.md` and policy file.
- [ ] `DESIGN.md` (maximum two pages).
- [x] `HELDOUT.md` locked to the five tutor-supplied SWE-rebench IDs.
- [ ] A, B, and Best run outputs on every held-out ID.
- [ ] Best decision traces.
- [ ] `RESULTS.md` (held-out tasks only).
- [ ] `FAILURES.md`.
- [ ] `CLAIMS.md`.
- [ ] `KNOWN_GAPS.md`.
- [ ] One-page `MEMO.md`.
- [ ] Final repository commit and link (plugin + surrounding files only; no Pi source copy).

---

# 12. Quality and Integrity Rules

These are non-negotiable.

1. Never invent Pi APIs or capabilities.
2. Never implement against undocumented assumptions without marking them.
3. Never let a decision engine override policy.
4. Never let task text weaken security constraints.
5. Never switch models without recording the decision and its economic estimate.
6. Never treat Pi session persistence as proof of provider prompt-cache warmth.
7. Never assume context survives a model switch unchanged.
8. Never rewrite the parent context outside Pi.
9. Never tune against held-out tasks (`HELDOUT.md`).
10. Never fabricate results, token usage, cost, latency, or cache metrics.
11. Never hide failures; document them.
12. Never claim a feature works without a test or observable evidence.
13. Keep credentials and API keys out of source control.
14. Run untrusted coding-agent/plugin workloads in an appropriately isolated environment.
15. Keep the implementation understandable enough that we can explain every major component and routing decision.
16. **Final submit scope (lead tutor):** commit **only** the plugin and the files around it (design, policy, eval artifacts, docs). Do **not** copy Pi’s source code into this repository. Depend on published `@earendil-works/pi-*` packages; do not vendor `node_modules` trees of Pi, clone Pi into `src/`, or submit Pi’s own tree as part of the deliverable.

If a requirement cannot be implemented because of Pi limitations, document the limitation and propose the smallest safe alternative.

## 12.1 What belongs in the final commit (and what does not)

**Commit / submit:**

- Plugin source under `src/` (or equivalent extension package).
- Tests, config, scripts that install/run the plugin.
- `PLAN.md`, `PI_RECON.md`, `DESIGN.md`, `POLICY.md` / policy YAML, `CLAIMS.md`, `KNOWN_GAPS.md`, `MEMO.md`.
- `HELDOUT.md`, `RESULTS.md`, `FAILURES.md`, `PREDICTIONS.md`.
- `runs/` and `traces/` artifacts needed to defend RESULTS (no secrets).
- Interim materials already required by the course (`interim/`, prior predictions) if still part of the same repo.

**Do not commit / do not submit as “our work”:**

- Pi agent source trees, forks of Pi, or copies of Pi packages unpacked into the repo.
- Large `node_modules/` of Pi (declare dependencies in `package.json`; install at eval time).
- API keys, `.env` with secrets, provider credentials.
- Extra SWE-rebench tasks presented as held-out results.
- Unrelated experiments that are not needed to install, run, or explain the plugin (keep probes under `experiments/` only if they support claims; do not treat them as the submission payload).

---

# 13. Working Method with the Coding Agent

Cursor is an implementation assistant, not the project architect or source of truth.

Use the following workflow for every phase:

1. Read this `PLAN.md`.
2. Read the relevant challenge requirement.
3. Inspect the existing code and verified APIs.
4. Propose a small implementation step.
5. Explain the design and trade-offs.
6. Implement only the agreed scope.
7. Add or update tests.
8. Run tests and inspect the output.
9. Update documentation and known limitations.
10. Report changed files, test results, and remaining work.

Do not ask Cursor to implement the entire project in one prompt.

Do not allow it to silently change the architecture or skip requirements.

When new evidence contradicts this plan:

- Stop.
- Explain the contradiction.
- Identify the affected requirements.
- Propose an adjustment.
- Update this plan only after the change is understood.

---

# 14. Immediate Next Actions

**Current status:** Interim submitted/graded. Phase 1–6 done. **Harbor H1/H2 closed** (Docker + Harbor 0.28.0 smoke; see `docs/HARBOR.md`). Held-out tasks locked in `HELDOUT.md`.

The immediate sequence for the **final (plugin + Harbor eval)** is:

1. ~~Phases 3–6~~ / ~~Harbor H1/H2 wiring~~.
2. **Phase 7:** receipts / observability polish (much of `/route` + decision JSONL already exists).
3. **K1 + real model pins** in `config/models.json`; bake full Routed Harness deps into eval image if needed.
4. Tune only on **non-held-out** SWE-rebench tasks; then run **A / B / Best on all five `HELDOUT.md` IDs**.
5. **Phase 11:** `RESULTS.md`, `FAILURES.md`, Brier vs `PREDICTIONS.md`, `CLAIMS.md`, `MEMO.md`.
6. Final commit: **plugin + surrounding course files only** — no Pi source tree, no secrets, no extra held-out substitutes.

**Next milestone:** K1 + real pins, then Phase 10 A/B/Best on the held-out five (Phase 7 polish in parallel if needed).

---

# 15. Definition of Success

The project is successful when:

- The plugin integrates cleanly with Pi.
- Two decision engines can be exchanged without changing policy.
- Policy independently enforces safety and cost constraints.
- Routing happens at the required levels.
- Switch economics are estimated before switching and compared with actual usage.
- Context integrity and compaction are handled explicitly.
- Engineers can inspect and disable routing.
- Every decision can be reconstructed from its trace.
- Harbor evaluation is reproducible.
- A, B, and Best are evaluated on the same held-out tasks.
- Results are honest, evidence-backed, and explainable.
- We can defend the architecture, implementation, limitations, and individual routing decisions.

**The objective is not to build the most complicated router. It is to build the smallest reliable system that satisfies the challenge, demonstrate its behavior with evidence, and understand exactly where it succeeds and fails.**