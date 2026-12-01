---
"@agent-native/core": patch
---

After an approved tool call runs, an identical call (same tool, same arguments) later in the same turn now gets the stored result instead of a second approval card. A call with different arguments still asks for approval.
