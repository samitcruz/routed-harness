# Providers and Economics

Prices and multipliers below are taken from provider documentation opened for this submission. Copperline’s pool and naming are world configuration. Always re-check live price sheets before production claims.

## Model pool (Copperline Best)

| Role | Example id | Provider | Relative input price (order of magnitude) |
|---|---|---|---|
| Frontier / strong | `anthropic/claude-sonnet-4-5` (or current Sonnet class) | Anthropic | High |
| Cheap / fast | `anthropic/claude-haiku-4-5` | Anthropic | Lower (challenge: most expensive ≥3× cheapest) |
| Cross-provider option | OpenAI GPT-class coding model | OpenAI | Configured so pool spans ≥2 providers |

Exact catalog ids in a given week are pinned in `models.json` / POLICY allowed list.

## Anthropic prompt caching (Prompt caching prices A)

**Documented** ([Anthropic Prompt caching](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching)):

- Default cache lifetime: **5 minutes** (refresh on use); optional **1-hour** TTL at higher write price.
- Multipliers (standard):
  - Cache **read**: **0.1×** base input
  - Cache **write** (5m): **1.25×** base input
  - Cache **write** (1h): **2×** base input
- Caching is prefix-based; changing the prefix (new system/tools/history shape, or a different model’s request packaging) prevents reuse of the prior entry.
- Minimum cacheable prompt length applies (model-dependent; commonly 1024 tokens class).

Example from challenge brief (frontier rates framing): on a **60,000-token warm prefix**, staying can cost on the order of `60000 × 0.05` token-equivalents at frontier price framing, while switching and rewriting cache at a fifth the base price can still be **several times** more expensive *on that call*. Copperline’s local calculator reproduced the qualitative result: warm switch to a cheaper Anthropic model was estimated **~3.27×** stay on that call (`experiments/phase2/output/switch-economics.json`, calculation experiment — not a live Anthropic invoice).

## OpenAI prompt caching (Prompt caching prices B)

**Documented** ([OpenAI Prompt caching](https://platform.openai.com/docs/guides/prompt-caching)):

- Enabled by default for supported models; reuse requires matching rendered prefix.
- Changing **model** affects caching behavior / eligibility of the prior prefix.
- Cache write and read multipliers are model-dependent (docs cite e.g. **1.25×** write for default lifetime classes and **0.1×** / **0.05×** reads on various models).
- Compaction / context management that replaces earlier content prevents reuse from the first changed token onward.
- Minimum cacheable length commonly **1024** tokens for recent model classes (confirm per model).

## Switch-cost model Copperline expects

Before returning a different physical model from `route()`:

```text
stay ≈  prefix_tokens × stay_cache_rate + expected_output × stay_output_rate
        (if warm: cache read rate; if cold: uncached or write rate per provider rules)

switch ≈ prefix_tokens × dest_cache_write_or_uncached_rate
         + expected_output × dest_output_rate
         (+ any lost reasoning / retry risk — not always monetized)
```

Assumptions that must be stated in traces:

- No cross-model prompt-cache reuse unless a provider documents otherwise (Copperline default: **none**).
- Warmth from idle time vs provider TTL.
- Whether compaction occurred since last successful cache write.

## Pi behaviors that change economics without changing price sheets

| Behavior | Effect | Evidence class |
|---|---|---|
| Virtual `route()` changes physical model between turns | Loses prior prompt cache (Pi docs: switching between turns loses prompt cache) | Verified docs |
| Cross-model thinking blocks dropped | Loses reasoning continuity; may cause retries / longer tool loops | Verified `pi-ai` transform |
| Compaction summary disables prompt-cache writes | Summary call won’t warm cache usefully; rebuilt context is a new prefix | Verified Pi compaction docs |
| `getContextUsage().tokens === null` after compaction | Estimator may use stale prefix size if not careful | Verified type comment |

## Observed local experiments (not live provider bills)

| Artifact | What it shows |
|---|---|
| `experiments/phase2/output/virtual-model-probe.jsonl` | Virtual selection stays `probe/auto`; physical dispatch alternates; assistant messages record physical models |
| `experiments/phase2/output/switch-economics.json` | Warm stay-vs-switch calculator under Anthropic-like multipliers; warm cheap switch does not pay on the first call |

These support mechanism realism. They do **not** prove a production incident occurred.
