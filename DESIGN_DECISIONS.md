# DESIGN_DECISIONS.md — Accepted Architecture Adjustments

**Status:** Accepted after Phase 1 reconnaissance  
**Date:** 2026-03-08  
**Sources:** `PLAN.md` (master plan, unchanged), `PI_RECON.md` (verified Pi APIs)  
**Scope:** Design decisions that reconcile the plan with Pi’s actual capabilities.  
**Rule:** `PLAN.md` is not modified by this file. Future plan edits require explicit agreement.

---

## Purpose

Phase 1 found that Pi supports the Routed Harness goals, but some plan-shaped assumptions should be implemented differently than the diagram in `PLAN.md` §3 suggests. This document records the **accepted adjustments** so Phase 2 (`DESIGN.md`) and later implementation use them without silently rewriting the master plan.

---

## Accepted adjustments (recon → design)

| # | Plan assumption | What Pi actually offers | Accepted design decision |
|---|---|---|---|
| 1 | Architecture ends at “Pi Model Selection → next LLM call” (often via `setModel`) | Prefer **`registerVirtualModel` + `route()`** per request; selection can stay virtual while the physical model changes each call | **Level-one routing is virtual-model-centric.** `setModel` is mainly for pin / `/route off` / baselines A and B |
| 2 | “Reasoning effort” as the primary product term | Pi’s API uses **thinking level** (`setThinkingLevel`, virtual `thinkingLevel`) | **Map challenge “effort” ↔ Pi thinking level** in design, policy, traces, and docs; do not invent a separate effort API |
| 3 | Plugin “selects a model” as one discrete step | Virtual routing can change the physical model **without** changing `ctx.model` | **Traces record selection vs dispatch:** virtual selection (`provider/id`, thinking level) and physical dispatch (model, thinking level, reason, policy rule) |
| 4 | Subtask routing TBD / possibly native | **No native subagents**; official pattern is an extension-spawned `pi` subprocess | **Level-two routing uses the subagent-extension pattern** (fresh context + written spec); distinguish clearly from native Pi features |
| 5 | Hooks assumed until verified | Full relevant hook surface is verified in `PI_RECON.md`; no invented hooks required for the core path | **Design and code only use verified APIs** from recon; unknowns stay experimental until proven |

---

## Independent policy boundary (clarification)

This restates and hardens `PLAN.md` §2.1 for implementation. It is accepted as a **non-negotiable boundary**, not an optional layer.

### Decision

1. **Engines only recommend.** A decision engine returns a candidate model, thinking level, confidence, and reason. It never writes the live session model and never bypasses policy.
2. **Policy decides alone.** After the engine returns, a separate policy evaluator applies floors, ceilings, sensitive-path tiers, step-up/step-down rules, and no-switch rules. The engine’s answer is advice only.
3. **Order is fixed in code:**  
   `observe → engine.recommend → policy.enforce → switch-economics → stay|switch → dispatch (via virtual route or pin)`.
4. **Nothing in task text can push below a floor.** Prompt injection against a hosted engine must not lower a policy floor. Floors are enforced in our policy code after the engine runs.
5. **Engines are swappable behind one interface** without changing policy files or policy evaluation code.
6. **Traces must show the split:** engine inputs/output, then which policy rule fired, then stay/switch estimates, then actual dispatch.

### Implications for virtual `route()`

`route()` is the Pi integration point, not the policy authority. Inside `route()` (or a module it calls), the call sequence must still be engine → policy → economics → physical model. Policy lives in our repository (human-readable `POLICY.md` + machine-readable policy file), not inside an LLM prompt alone.

### Implications for `/route off`

Disabling routing pins a physical model (via `setModel` or selecting a non-virtual model) and skips engine/policy routing for subsequent calls until re-enabled. Policy floors that apply to pinned baselines remain a separate product question for Phase 2; default: off means human-chosen pin, no dynamic routing.

---

## How these decisions map to later phases

| Phase | Use of this document |
|---|---|
| Phase 1 experiments | Still required for cache economics, Harbor extension injection, compaction/usage, subagent attribution — see `PI_RECON.md` §12 |
| Phase 2 `DESIGN.md` | Must adopt virtual-model Level one, thinking-level naming, selection/dispatch traces, subprocess subtasks, verified hooks only, and the policy boundary above |
| Phase 3+ implementation | Reject PRs that call `setModel` from an engine, or that let engine output dispatch without policy |

---

## Explicitly not changed

- `PLAN.md` remains the master objectives/phases/deliverables document.
- Challenge requirements (two engines, switch pricing, two routing levels, signals, `/route`, Harbor A/B/Best) are unchanged.
- Feasibility remains **yes** per `PI_RECON.md`.

---

## Next step

Complete Phase 1 gate **experiments** listed in `PI_RECON.md` (especially virtual route → physical message, stay vs switch cache, Harbor stub extension). Then Phase 2 design, writing `DESIGN.md` against this file and `PLAN.md`.
