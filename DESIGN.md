# DESIGN.md — Routed Harness (≤2 pages)

**Pi:** `@earendil-works/pi-coding-agent@1.8.0`  
**Integration:** virtual model + `route()` (not engine-owned `setModel`)  
**Sources:** `DESIGN_DECISIONS.md`, `PI_RECON.md`, Phase 2 probes, `POLICY.md`, `SUBTASK.md`

## Level-one routing

Best selects virtual model `copperline/auto`. Every LLM request (user / continuation / retry / direct) runs `route()` before dispatch. Selection stays virtual; assistant messages record the **physical** model and thinking level.

```
observe → engine.recommend → policy.enforce → switch-economics → stay|switch → dispatch
```

- **Engines** only recommend `{ tier, thinkingLevel, confidence, reason }`. They never call `setModel`. Default: `ROUTED_ENGINE=heuristic`; `hosted` uses classifier when present, else deterministic substitute (E1).
- **Policy** alone applies floors, sticky thinking, signal step-up/down, and allowed pool. Machine file: `config/policy.yaml` v0.6.0.
- **Execution signals:** `toolErrorStreak` (`tool_execution_end`) and `retryCount` (`reason=retry`) with dwell + cooldown anti-oscillation.
- **Economics** estimates stay vs switch before optional model changes. Policy lifts / force-stay / signal-driven switches are never vetoed by cost.
- **Thinking level** is Pi’s term (maps challenge “effort”); virtual level is an input to the router.

Traces record **selection** vs **dispatch** plus policy rule, estimates, and signal snapshot.

## Level-two routing (subtasks)

Tool `route_subtask` spawns an isolated `pi` subprocess with a written agent spec ([`agents/scout.md`](agents/scout.md)). Fresh context only; parent transcript is not rewritten. Child usage is rolled into the parent via `appendUsage({ kind: "subagent" })` — see [`SUBTASK.md`](SUBTASK.md). Harbor aggregation of those entries remains **S1**.

## Human control

| Command | Behavior |
|---|---|
| `/route` | Status: virtual on/off, last dispatch, pin target |
| `/route off` | Pin a physical model via `setModel`; skip dynamic routing until the user selects `copperline/auto` again |

Baselines **A** (strong pin) and **B** (cheap pin) use physical models without the virtual entry. **Best** uses `copperline/auto`.

## Phase status

| Piece | Status |
|---|---|
| Virtual `route()` | Done (Phase 3+) |
| Heuristic + hosted engines | Done (Phase 4) |
| Policy floors / sticky / allowed pool | Done (Phase 4–5) |
| Cache-aware stay vs switch | Done (Phase 5) |
| Execution signals + step-up/down + cooldown | Done (Phase 6) |
| Subtask subprocess + written spec + appendUsage | Done (Phase 6) |
| Harbor H1/H2 smoke (Docker) | Done — see `docs/HARBOR.md` |
| Held-out A/B/Best (Phase 10) | Open — needs K1 + real pins |
| Receipts polish (Phase 7) | Partial (`/route`, decision JSONL) |

## Package boundary

This repo is the **plugin and course artifacts only**. It depends on published `@earendil-works/pi-*`; it does not vendor Pi source.
