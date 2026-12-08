---
"@agent-native/core": patch
"@agent-native/dispatch": patch
"@agent-native/toolkit": patch
---

Usage pricing now matches the current Claude rate card (Sonnet 5 and 5.5, Opus 4.5 through 5.5, Haiku 4.5 and 5.5 with its over-100k prompt tier, Fable and Mythos 5.1) and prices 5m and 1h cache writes separately. The Anthropic and Builder engines now report the 1h share of cache writes, and each model call is priced on its own so tiers hold across a multi-call run. Models without a listed rate no longer fall back to Sonnet pricing: `calculateCost` throws `UnpricedModelError`, `hasModelPricing` reports whether a model is priced, and `recordUsage` stores such calls with cost source `unavailable`. Adds nullable-safe `cache_write_1h_tokens` columns to `token_usage` and `agent_trace_spans`. Run cost breakdowns price each traced call on its own, so the Haiku 5.5 long-prompt tier is never applied to summed prompts, trace spans and summaries for an unpriced model are marked cost unavailable instead of recorded as free, and dated Claude ids such as `claude-fable-5-20261001` keep their major-version rate.
