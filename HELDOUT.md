# HELDOUT.md — Week 1 Final shared SWE-rebench tasks

**Source:** Lead tutor (program team), Friday held-out set.  
**Rule:** Commit this list **unchanged**. Run configurations **A**, **B**, and **Best** on every ID. Do not tune against these tasks. Do not report other tasks in `RESULTS.md`.

All tasks are from the SWE-rebench leaderboard dataset on Harbor.

| # | Task ID | Harbor URL |
|---|---|---|
| 1 | `nesquena__hermes-webui-330_interface` | https://hub.harborframework.com/tasks/swe-rebench/nesquena__hermes-webui-330_interface |
| 2 | `pyinfra-dev__pyinfra-1679_interface` | https://hub.harborframework.com/tasks/swe-rebench/pyinfra-dev__pyinfra-1679_interface |
| 3 | `copier-org__copier-2646` | https://hub.harborframework.com/tasks/swe-rebench/copier-org__copier-2646 |
| 4 | `olofk__fusesoc-776_interface` | https://hub.harborframework.com/tasks/swe-rebench/olofk__fusesoc-776_interface |
| 5 | `sigma67__ytmusicapi-909_interface` | https://hub.harborframework.com/tasks/swe-rebench/sigma67__ytmusicapi-909_interface |

## Eval configurations (reminder)

| Config | Meaning |
|---|---|
| **A** | Strongest model, default thinking / effort (pinned) |
| **B** | Cheapest model, default thinking / effort (pinned) |
| **Best** | Routed Harness plugin (selected engine) |

Preserve run outputs under `runs/` and Best decision records under `traces/`.
