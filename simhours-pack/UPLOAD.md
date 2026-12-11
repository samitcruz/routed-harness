# Upload this pack to Sim Hours

## Zip

File: `../copperline-routed-harness-pack.zip` (created next to this folder)

## Steps on Sim Hours Play / Project card

1. **Upload package (zip)** → select `copperline-routed-harness-pack.zip`
2. Click **Check** (compiles; keeps nothing)
3. If Check fails, copy the error codes here and fix YAML (often fault-hook or action names on `software/model-router` / `software/llm-provider`)
4. **Save drafts** when Check is clean
5. Run **Check** / admission on each scenario until admitted
6. Play each incident (you + baseline) → fill `interim/PLAYS.md`
7. When checklist is green → **Submit the project**

## Package layout

```text
world.yaml
scenarios/warm-session-cold-bill/{scenario,sealed,rubric}.yaml
scenarios/plan-vanished-mid-turn/{scenario,sealed,rubric}.yaml
scenarios/floor-did-not-hold/{scenario,sealed,rubric}.yaml
```

## Mapping to interim drafts

| Pack scenario id | Interim | Locus |
|---|---|---|
| `warm-session-cold-bill` | SCENARIO_01 | Plugin economics |
| `plan-vanished-mid-turn` | SCENARIO_02 | Provider/Pi thinking drop |
| `floor-did-not-hold` | SCENARIO_03 | Plugin policy bypass |

World id in files: `software/copperline-routed-harness` (engine may prefix your handle).

## Library surface used (compile-safe)

Published `software/model-router@1.0.0` (confirmed via Check on floor scenario):

- fault hook: `policy_field_renamed`
- action: `set_plugin_field` (field `min_tier` restores `derive.floor`)
- fix check: `derive.floor`

`software/llm-provider` has **no** `set_plugin_field` — decoy actions stay on `router`.

House brief fields required on every template: `on_call_for`, `now`.
