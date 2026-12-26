---
"@agent-native/core": patch
---

Start the semantic search PGlite spec's setup at module load instead of inside its beforeAll hook, so contended CI workers no longer spend the 30s hook budget on dynamic imports and the first PGlite queries.
