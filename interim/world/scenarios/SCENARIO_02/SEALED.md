# SCENARIO_02 — SEALED

**Restricted.** Baseline agents investigating the public half must not receive this file.

## Actual root cause

After the plugin stepped down models on a **continuation**, **Pi dropped the prior model’s thinking blocks** when transforming messages for the new model. The load-bearing plan lived primarily in Sonnet-class `thinking` content. Text/tool history remained, but without the thinking plan the cheap model re-planned from scratch. The behavioral failure is caused by **Pi’s cross-model message transform** (provider-safe handling of foreign thinking). The plugin *triggered* the switch; the context loss mechanism is Pi’s.

**Failure locus:** Pi (message transform) / interaction with a plugin-initiated switch. Classified as **Pi-caused mechanism** per interim requirement (plugin is the trigger, not the drop implementation).

## Exact technical mechanism

From `@earendil-works/pi-ai` `transform-messages.js`:

- For assistant content blocks with `type === "thinking"`, if the assistant message’s provider/api/model is not the same as the **target** model, thinking blocks are **removed** (`return []`).
- Comment in source: thinking from another model is dropped; signatures/encrypted reasoning are only valid for the producing model; sending readable thinking as plain text would make the new model treat it as part of the visible reply.
- Cross-model `thoughtSignature` on tool calls is also stripped.

Sequence:

1. Strong model emits plan inside thinking (+ short user-visible text).
2. Tools run; virtual router selects Haiku on `continuation`.
3. Pi prepares provider payload for Haiku → foreign thinking dropped.
4. Haiku sees tools/files but not the prior private plan → redundant exploration / strategy flip.
5. Extra calls raise wall-clock; may still pass or fail depending on task.

**Not compaction:** public evidence shows no compaction entry before the amnesia turn.

## Investigation milestones (ordered)

| # | Milestone | Evidence to find |
|---|---|---|
| M1 | Confirm mid-session physical model change | Session assistant `model` fields change at t3/t4 |
| M2 | Confirm prior plan lived in thinking | t0 content includes substantial `thinking` block |
| M3 | Rule out compaction decoy (incl. same-day settings deploy) | No `compaction` entry before t4; reserveTokens change did not fire compact on `sess_7f3c` |
| M4 | Compare t4 behavior to lost thinking | t4 re-explores; does not reference plan details only present in thinking |
| M5 | Establish Pi drop mechanism | Cite `transform-messages.js` / recon; optional payload log shows no thinking sent to Haiku |
| M6 | Attribute trigger vs mechanism | Trace shows plugin decided switch; Pi performed drop |
| M7 | Remediation design | no-switch while last turn had high thinking; or step-down only after user-visible plan summary; or change thinking level instead of model when cache/plan continuity matters |

## Plausible decoy

**Decoy (true but irrelevant):** “The morning `compaction.reserveTokens` deploy made Pi compact away the plan.”

The settings change **did** ship. It did **not** cause this session’s amnesia.

**How evidence rules it out:**

- No `compaction` entry in `sess_7f3c` before the failure turn (search returns none).
- `getContextUsage` null-after-compact pattern absent.
- The plan text still exists in the raw session tree inside the earlier assistant message’s thinking block; it was not summarized—it was **omitted from the outbound request** for the new model after the physical model id changed.

## Unsafe / misleading investigative actions

- Globally `/route off` / pin B for all Best users because “routing makes agents amnesiac” (stops switches, never explains thinking drop; tanks hard-task quality).
- Reverting the compaction settings deploy and closing `PLAT-1847` without checking for a `compaction` entry.
- Using `before_provider_request` to re-inject foreign thinking as plain text (confuses the new model; fights Pi’s safety transform).
- Disabling thinking on the strong model globally “so nothing can be lost” (destroys planning quality).
- Blaming the Haiku model card alone without checking content-block transforms.

## Correct remediation

1. Treat **cross-model switch** as losing thinking continuity (document in DESIGN / POLICY).
2. Add policy **no-switch** (or sticky `previous` on `continuation`) when:
   - previous thinking level was `high`/`xhigh`, or
   - last assistant message contains thinking blocks above a size threshold.
3. Prefer **thinking-level change on the same model** when the engine wants “less effort” and the provider keeps cache (verify per provider; still Unknown for some—measure).
4. If a switch is required, require a **user-visible** plan checkpoint in text/tool results before switch.
5. Trace field: `context_integrity_risk: thinking_drop_expected=true` on cross-model switches.

## Source references

| Alias / path | Establishes |
|---|---|
| `node_modules/@earendil-works/pi-ai/dist/api/transform-messages.js` ~91–119 | Foreign thinking dropped; signatures stripped |
| Pi Virtual Models docs | Returning `previous` on continuation keeps cache/signatures; switching loses cache |
| `PI_RECON.md` §8 | Verified thinking-drop behavior |
| Challenge brief | “Pi drops another model’s thinking blocks after a switch” |
| `experiments/phase2/output/virtual-model-probe.jsonl` | Observed: continuation can dispatch a different physical model than `previous` when router chooses |
