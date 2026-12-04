---
"@agent-native/core": patch
---

Return explicitly authored 4xx refusal messages from `actionErrorMessage()`, including the next free name suggested by `nameTaken()`, while withholding text from framework denials and unexpected server failures.
