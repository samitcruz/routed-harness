# POLICY.md — Routed Harness

Machine source of truth: [`config/policy.yaml`](config/policy.yaml) (version **0.6.0**).  
Engines recommend; **policy enforces**. Engines cannot set passthrough or skip rules.

## Rules

| Rule id | When | Effect |
|---|---|---|
| `allowed_pool` | Recommended tier not in `allowed_tiers` | Clamp to nearest allowed tier (default strong) |
| `no_switch_continuation_thinking` | `continuation` / `retry` and previous thinking ≥ `high` (or plan-phase) | Force stay on previous physical model |
| `floor_sensitive_path_strong` | Touched / sniffed path matches `sensitive_path_globs` | Minimum tier = `strong` |
| `step_up_on_tool_errors` | `toolErrorStreak ≥ tool_error_streak_step_up` and cooldown clear | Lift to `strong` |
| `step_up_on_retry` | `retryCount ≥ retry_step_up` and cooldown clear | Lift to `strong` |
| `step_down_on_stable` | Engine advises cheap, previous strong, dwell ≥ min, no errors/retries, cooldown clear | Allow step-down to `cheap` |
| `engine_ok` | Recommendation already satisfies floors / sticky / signals | Allow engine tier / thinking |

## Order inside `policy.enforce`

1. Clamp unknown tiers (`allowed_pool`).
2. Sticky thinking integrity (`no_switch_continuation_thinking`) — wins over signals.
3. Sensitive-path floor (`floor_sensitive_path_strong`).
4. Signal step-up (`step_up_on_tool_errors` / `step_up_on_retry`).
5. Signal step-down (`step_down_on_stable`) — never under sticky/floor.
6. Otherwise allow (`engine_ok`).

## Anti-oscillation (Phase 6)

- `min_dwell_before_signal_switch` (default **2**) required before signal step-down.
- `signal_switch_cooldown_turns` (default **1**) after any signal-driven switch blocks further signal switches.

Economics runs **after** policy and may only refuse an optional switch (`decision === allow`); it cannot override sticky stay, floors, or signal-driven lifts/step-downs.

## Hosted engine

When `ROUTED_ENGINE=hosted` and classifier credentials are missing, the **hosted substitute** still produces a recommendation that **must** pass this policy. See `KNOWN_GAPS.md` **E1**.
