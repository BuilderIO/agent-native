---
"@agent-native/toolkit": patch
---

Keep an open editor from staying behind the saved body: it starts from the body its live copy really holds, and asks again when the server could not take the newer one in yet. Once nothing is unsaved, a host can offer the whole saved body as the last step.
