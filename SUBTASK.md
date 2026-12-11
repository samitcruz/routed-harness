# SUBTASK.md — Level-two routing

Independent subtasks use an extension-spawned **Pi subprocess** (no native subagents). Parent session context is **not** rewritten.

## Contract

| | |
|---|---|
| **Tool** | `route_subtask` |
| **Input** | `{ prompt: string, agent?: string }` (`agent` default `scout`) |
| **Spec** | Written markdown under [`agents/`](agents/) with YAML frontmatter (`name`, `tools`, `model`, body = system prompt) |
| **Output** | `{ ok, text, error?, usage?, model?, exitCode? }` as tool result JSON |
| **Usage** | On success, parent calls `pi.appendUsage({ kind: "subagent", … })` (local accounting; Harbor aggregation still **S1**) |

## Guarantees

- Child runs with `--mode json -p --no-session` and a fresh context.
- Only the tool `prompt` (+ agent system prompt file) is passed — not the parent transcript.
- Spawn / non-zero exit failures return `{ ok: false, error }` without crashing the parent.

## Example

```
route_subtask({ prompt: "Locate auth middleware entry points", agent: "scout" })
```
