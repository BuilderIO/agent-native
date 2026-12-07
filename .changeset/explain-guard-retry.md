---
"@agent-native/core": patch
---

When a final-response guard withdraws a draft and retries, the chat now shows a short status explaining why instead of going blank. Guards can set `retryNotice` to a plain one-sentence reason; otherwise the status reads "Rechecking this answer before finishing." The write-receipt check uses "Checking that the changes were saved."
