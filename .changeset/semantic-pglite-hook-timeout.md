---
"@agent-native/core": patch
---

Give the semantic search PGlite spec's setup hook its own 120s budget: starting setup at module load (#12230) was not enough on contended CI runners, where the remaining imports and first PGlite queries still exceeded the 30s hook timeout and skipped the whole file.
