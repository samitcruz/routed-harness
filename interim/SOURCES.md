# Sources

For each routing-failure mechanism: citation, what it establishes, and evidence class.  
**Do not treat inferences as documentation.** Aliases in **bold** match the Week 1 brief where applicable.

Evidence classes:

- **Verified** — read from official docs or installed source in this workspace.
- **Observed** — produced by local experiments under `experiments/` (named files).
- **Inferred** — reasonable conclusion from verified facts; may be wrong.
- **Copperline** — world/ops fiction consistent with the challenge (not a product claim).
- **Challenge** — requirement or example from TRP2 Week 1 documents.

---

## Platform and recon baselines

| Alias / path | Class | Establishes |
|---|---|---|
| `@earendil-works/pi-coding-agent@1.8.0` (workspace `node_modules`) | Verified | Package identity, extension API surface |
| [Pi Extensions](https://docs.pi.dev/latest/extensions) | Verified | Extension load model, hooks including compaction and provider request |
| [Pi Virtual Models](https://docs.pi.dev/latest/virtual-models) | Verified | `registerVirtualModel` / `route()`; selection vs dispatch; switching between turns loses prompt cache; sticky `previous` on continuation |
| [Pi Compaction](https://docs.pi.dev/latest/compaction) | Verified | Summary + keep-recent rewrite; **summarization requests disable prompt-cache writes** |
| `PI_RECON.md` | Verified lead (re-checked for cited items) | Research map; used as lead, not sole authority |
| `DESIGN_DECISIONS.md` | Copperline accepted design | Engines recommend; policy enforces after; virtual-model-centric routing |
| `PLAN.md` §2.1, Phase 8 | Challenge / plan | Engine–policy separation; interim deliverable shape |
| TRP2 Week 1 Interim doc | Challenge | World + ≥3 scenarios; public/sealed; predictions; admission gate |
| `docs/TRP-Interim-Detail.pdf` | Challenge | Adds `PLAYS.md`, admit dates, play-through-debrief, Copperline as payments company |
| TRP2 Week 1 brief | Challenge | Warm-prefix switch arithmetic; Harbor eval; policy floors |
| **Brier 1950** (brief alias) | Challenge | Predictions scored Saturday against `FAILURES.md` |
| **Pi extensions** (brief alias) | Challenge | Extension API; model selection / request hooks |
| **Jev injection report 2026** (brief alias) | Challenge | Task text can steer a router (SCENARIO_03) |

---

## Mechanism A — Warm switch cache-write economics (`SCENARIO_01`)

### Citations

| Alias / path | Class | What it establishes |
|---|---|---|
| **Prompt caching prices A** — [Anthropic Prompt caching](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) | Verified | Default ~5-minute cache TTL; cache read **0.1×** base input; 5m cache write **1.25×**; 1h write **2×**; prefix-based reuse |
| Week 1 brief warm-prefix example | Challenge | Staying on warm frontier prefix can be far cheaper than switching even to a much cheaper model on that call |
| [Pi Virtual Models](https://docs.pi.dev/latest/virtual-models) | Verified | “Switching models between turns is allowed but loses the prompt cache.” |
| `experiments/phase2/output/switch-economics.json` | Observed | Under Anthropic-like multipliers, 60k warm Sonnet→Haiku switch estimate ≈ **3.27×** stay; cold switch can pay |
| `PI_RECON.md` §7 | Verified | Pi exposes post-call `Usage` (`cacheRead`/`cacheWrite`); **switch-cost math is plugin-owned** |
| OpenAI Prompt caching (**Prompt caching prices B**) | Verified | Model change affects cache reuse; write/read multipliers exist and are model-dependent; compaction breaks reuse from first changed token |

### Distinctions

- **Documented:** multipliers, TTL, “switch loses cache.”
- **Observed:** calculator output in-repo; **not** a live Anthropic invoice for a Harbor Best run.
- **Scenario event:** synthetic dashboard/trace fragments in `PUBLIC.md` illustrate the incident shape; they are **not** claimed as executed production runs.
- **Inference:** a plugin that prices switches with destination *read* rates will systematically approve harmful warm switches.

### Uncertainty

- Exact billed fields can differ by gateway (`cost.totalFromProvider`).
- Live Harbor Best has not yet proven this failure in `FAILURES.md` (predictions are forward-looking).

---

## Mechanism B — Cross-model thinking drop (`SCENARIO_02`)

### Citations

| Alias / path | Class | What it establishes |
|---|---|---|
| `node_modules/@earendil-works/pi-ai/dist/api/transform-messages.js` lines ~91–119 | Verified | Thinking blocks from another model are dropped; cross-model `thoughtSignature` stripped; rationale in source comments |
| Week 1 brief | Challenge | States Pi drops another model’s thinking blocks after a switch |
| `PI_RECON.md` §8 | Verified | Same finding recorded during recon |
| [Pi Virtual Models](https://docs.pi.dev/latest/virtual-models) | Verified | Continuations should often stick to `previous` to keep caches/signatures; routers may still switch |
| `experiments/phase2/output/virtual-model-probe.jsonl` | Observed | Virtual router can dispatch a **different** physical model on `continuation` than `previous` when the router chooses; assistant messages record physical models |

### Distinctions

- **Documented/Verified:** drop behavior is in shipping `pi-ai` code.
- **Observed:** probe shows cross-model continuation *dispatch* is possible with virtual routing (faux provider; not a quality evaluation).
- **Scenario event:** `sess_7f3c` timeline is synthetic illustration.
- **Inference:** if the only copy of the plan is in thinking, post-switch quality/retries suffer.

### Uncertainty

- Whether providers retain cache across **thinking-level-only** changes: **Unknown** (recon); do not claim in sealed remedies as fact without measurement.
- Magnitude of quality loss is task-dependent (not measured on SWE-rebench here).

---

## Mechanism C — Engine advice without independent policy (`SCENARIO_03`)

### Citations

| Alias / path | Class | What it establishes |
|---|---|---|
| `DESIGN_DECISIONS.md` “Independent policy boundary” | Copperline design | Fixed order observe → recommend → **enforce** → economics → dispatch; engines never write live model |
| `PLAN.md` §2.1 | Plan / challenge alignment | Engine and policy must be separate; security constraints precede optimization |
| Week 1 brief / final rubric “Policy and engines” | Challenge | Floors applied after engine answer; engines swappable; injection question: attacker gain if floors hold |
| **Jev injection report 2026** (brief alias; Pulumi blog cited in brief) | Challenge citation | Reports task text influencing a router’s choice at high rate in an independent eval (full eval not re-opened here) |
| [Pi Virtual Models](https://docs.pi.dev/latest/virtual-models) + `examples/extensions/jev-router.ts` | Verified | `route()` is the dispatch hook; example routers encode phase/sticky behavior—**policy floors are not provided by Pi** |

### Distinctions

- **Documented by Pi:** virtual routing API exists; **no** built-in Copperline policy engine.
- **Copperline requirement:** independent enforce().
- **Scenario event:** `engine_passthrough` bug and issue-body sentence are **hypothetical integration failures** consistent with the design risk—not observed in a finished plugin (plugin not implemented by this agent).
- **Inference:** if hosted path skips enforce(), injection-shaped text can produce below-floor dispatch even when POLICY.md is correct.

### Uncertainty

- Hosted classifier API availability (`classify` / Jev-like) may vary; scenario holds for any LLM/hosted engine whose output can be wired straight to dispatch.
- No claim that Copperline’s final code contains `engine_passthrough`; prediction estimates the chance it appears in this week’s runs/failures.

---

## Mechanism D — Compaction vs cache warmth (supporting world knowledge; not a fourth admitted scenario)

Documented for investigators and for economics in Scenario 01 milestone checks:

| Alias / path | Class | Establishes |
|---|---|---|
| [Pi Compaction](https://docs.pi.dev/latest/compaction) | Verified | Summary requests disable prompt-cache writes; context rebuilt from summary + recent |
| `ContextUsage` in `types.d.ts` (~line 223) | Verified | `tokens` may be `null` right after compaction before next LLM response |
| OpenAI Prompt caching (compaction / context_management note) | Verified | Replacing earlier content prevents reuse from first changed token |

**Inference:** routers that keep `cache_state=warm` across compaction will mis-estimate stay/switch. Eligible as a future scenario; not required for the three admitted ones.

---

## Harbor

| Alias / path | Class | Establishes |
|---|---|---|
| **Harbor agents** — Harbor Pi adapter (`pi.py` upstream) | Verified via recon fetch notes | Non-interactive Pi, `--extension`, `--provider`, `--model`, session logs |
| Exact kwargs for extra custom router extension beside Harbor defaults | Unknown / Inferred workable | Must be proven in Phase 2; world marks as Platform ownership |

---

## Experiment artifacts referenced

| Path | Class | Used by |
|---|---|---|
| `experiments/phase2/output/switch-economics.json` | Observed calculator | SCENARIO_01 realism / prediction |
| `experiments/phase2/output/virtual-model-probe.jsonl` | Observed faux-provider probe | SCENARIO_02 trigger realism |

These are **not** fabricated citations. They are local files generated in this repository’s Phase 2 experiments. They are also **not** live multi-provider Harbor cost proofs.

---

## Full reference list (aliases)

| Alias | Full reference |
|---|---|
| Prompt caching prices A | Anthropic, Prompt caching, Claude developer documentation. https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching (opened for this submission) |
| Prompt caching prices B | OpenAI, Prompt caching, API documentation. https://platform.openai.com/docs/guides/prompt-caching |
| Pi Virtual Models | https://docs.pi.dev/latest/virtual-models |
| Pi Compaction | https://docs.pi.dev/latest/compaction |
| Pi Extensions | https://docs.pi.dev/latest/extensions |
| Harbor agents | Harbor framework Pi adapter (`src/harbor/agents/installed/pi.py`) |
| Brier 1950 | Glenn W. Brier, Verification of forecasts expressed in terms of probability, Monthly Weather Review 78(1):1–3, 1950 |
| Jev injection report 2026 | Pulumi blog / brief alias (independent eval cited in Week 1 brief; full eval not re-opened here) |
| TRP-Interim-Detail | `docs/TRP-Interim-Detail.pdf` — Week 1 Interim detail (plays, admit dates, submit paths) |
| transform-messages | `node_modules/@earendil-works/pi-ai/dist/api/transform-messages.js` (~91–119) |
| switch-economics.json | `experiments/phase2/output/switch-economics.json` |
| virtual-model-probe.jsonl | `experiments/phase2/output/virtual-model-probe.jsonl` |

### Mechanism → sealed source cross-check

| Incident | Sealed cites | Present in this file |
|---|---|---|
| SCENARIO_01 | Prices A, Virtual Models, brief warm-prefix, switch-economics.json, PI_RECON, DESIGN_DECISIONS | Yes (Mechanism A + baselines) |
| SCENARIO_02 | transform-messages.js, Virtual Models, PI_RECON §8, brief, virtual-model-probe.jsonl | Yes (Mechanism B) |
| SCENARIO_03 | Jev injection alias, DESIGN_DECISIONS, PLAN §2.1, Virtual Models / jev-router, final policy rubric | Yes (Mechanism C) |
