---
"@agent-native/core": minor
---

The approval page of a paused A2A task shows the action's `approvalNotice`, computed as the signed-in owner each time they open the page and not stored. When it can't be computed, the page says so. `createProviderApiRequestAction` accepts `approvalNotice`.
