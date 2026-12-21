---
"@agent-native/core": patch
"@agent-native/dispatch": patch
"@agent-native/toolkit": patch
---

Start Builder agent runs as the connected credential's owner instead of naming the signed-in user, so organization members can create apps and request code changes over the workspace's shared Builder connection. Dispatch now reports a Builder 4xx as a rejection with Builder's reason instead of calling it temporary, and suggested app ids are a few words cut at word boundaries rather than a truncated sentence.
