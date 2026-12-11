---
"@agent-native/core": patch
---

Route the agent-chat endpoint through `createChatRunHandler`, the seam a faster run pipeline will replace the current handler behind, request type by request type. Behavior is unchanged.
