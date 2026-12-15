---
"@agent-native/toolkit": minor
"@agent-native/core": patch
---

Dashboard tables draw `GROUP BY ROLLUP` subtotal rows: set `config.subtotalKey` to the column holding each row's `GROUPING()` level, and captures keep it.
