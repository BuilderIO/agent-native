---
"@agent-native/core": patch
---

Load a chat turn's prompt resources in three statements instead of about seventeen: one owner snapshot serves the index, instruction and memory reads, and `resourceGetMany` / `resourceGetManySettled` fetch resource bodies in one batched query.
