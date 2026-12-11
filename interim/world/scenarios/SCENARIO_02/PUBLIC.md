# SCENARIO_02 — The Plan That Vanished Mid-Turn

**Public half only.** Do not infer a root cause from this file alone.

## Identifier

- **ID:** `SCENARIO_02`
- **Title:** The Plan That Vanished Mid-Turn
- **World:** Copperline Agent Platform
- **Config affected:** Best (`copperline/auto`)
- **Primary responders:** Routing engineer (quality) → Eval

## Initial symptoms

1. SWE Alex files ticket `PLAT-1847`: “On Best, the agent wrote a solid multi-step plan with thinking, then after a tool batch it suddenly acted like the plan never existed—re-explored files it already understood, flipped strategies, burned tokens.”
2. Eval notes Best **wall-clock** and **LLM call count** up on three tuning tasks that show a mid-session model change; pass/fail mixed.
3. Quality Slack snippet: “Looks like compaction ate the plan” — unverified.
4. Cost dashboard for those tasks is only mildly elevated; this is primarily a **behavior / retry** incident, not a pure bill spike.
5. `/route` on a reproduced session shows a step-down from Sonnet-class → Haiku-class on a `continuation` request after tools, with engine reason `heuristic: low_complexity_edit`.
6. Same morning, Platform merged `settings` change `compaction.reserveTokens: 16384 → 20000` for the payments monorepo agent dir (deploy note: “reduce overflow surprises”). `#agent-quality` already links that deploy to Alex’s ticket.

## Environment context

- Same Pi 1.8.0 + Routed Harness Best stack as other scenarios.
- Thinking level on the strong model was `high` for the planning turn.
- Session includes tool calls (`read`, `grep`, `edit`) between the planning assistant message and the post-switch continuation.
- Harbor and interactive Pi both reproducible with the attached session id `sess_7f3c`.

## What the investigating engineer initially knows

- A physical model switch occurred mid-task under Best.
- The user-visible complaint is lost plan / redundant exploration, not an API 5xx.
- Compaction may or may not have run; not yet checked.
- A real compaction-settings deploy landed the same day (tempting blame target).
- Policy allowed the step-down (`allow_step_down_non_sensitive`).
- A and B baselines on the same task id do not show the same “amnesia” pattern (A stays on strong; B never had the strong plan).

## Available logs and evidence

| Evidence | How to obtain |
|---|---|
| Session JSONL for `sess_7f3c` | Local agent dir or Harbor logs |
| Assistant messages: `provider`, `model`, `thinkingLevel`, content blocks | Session JSONL |
| Decision records around the switch | `traces/` linked by session/task |
| Compaction entries | Session JSONL type `compaction` |
| Compaction settings deploy | Agent-dir `settings.json` diff / Platform deploy note |
| Provider request payload sample (if debug extension enabled) | Optional `before_provider_request` probe logs |
| Ticket reproduction notes | `PLAT-1847` |

### Illustrative public fragments (synthetic scenario evidence)

**Timeline (abbreviated):**

```text
t0  assistant  anthropic/claude-sonnet-4-5  thinkingLevel=high
    content: [thinking: <long plan...>, text: "I'll inspect auth next"]
t1  tool_result  read  src/auth/session.ts
t2  tool_result  grep  validateSession
t3  ROUTE decision: switch -> anthropic/claude-haiku-4-5  thinking=low
    reason: heuristic: low_complexity_edit
t4  assistant  anthropic/claude-haiku-4-5  thinkingLevel=low
    text: "Let me start by exploring the repository structure..."
```

**Decision record:**

```json
{
  "session_id": "sess_7f3c",
  "request_reason": "continuation",
  "previous_physical": "anthropic/claude-sonnet-4-5",
  "engine_candidate": "anthropic/claude-haiku-4-5",
  "policy_rule": "allow_step_down_non_sensitive",
  "decision": "switch",
  "dispatched": "anthropic/claude-haiku-4-5"
}
```

**Compaction check (public):** session search for `"type":"compaction"` returns **no hits** before `t4`.

## Investigation starting point

1. Reproduce or open `sess_7f3c` session JSONL.
2. List every assistant message’s physical model and whether it contained `thinking` blocks.
3. Identify the first assistant message after the model id changes; compare its behavior to the prior plan.
4. Inspect what Pi would send to the new model (docs + optional payload probe): which prior blocks survive a cross-model continuation.
5. Only after that, consider whether the plugin should have applied a no-switch rule while high-thinking content was still load-bearing.

Do not immediately “fix” by rewriting conversation history in `before_provider_request`.
