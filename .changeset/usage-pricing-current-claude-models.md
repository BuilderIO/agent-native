---
"@agent-native/core": patch
---

Usage pricing now matches the current Claude rate card (Sonnet 5 and 5.5, Opus 4.5 through 5.5, Haiku 4.5 and 5.5 with its over-100k prompt tier, Fable and Mythos 5.1) and prices 1h cache writes separately from 5m writes via the new `cacheWrite1hTokens` argument. Models without a listed rate no longer fall back to Sonnet pricing: `calculateCost` throws `UnpricedModelError`, `hasModelPricing` reports whether a model is priced, and `recordUsage` stores such calls with cost source `unavailable`.
