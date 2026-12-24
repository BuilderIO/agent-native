---
"@agent-native/core": minor
---

The approval page of a paused A2A task shows the action's `approvalNotice`, computed as the signed-in owner each time they open the page and not stored. When it can't be computed, the page says so and the action can't be approved until a reload loads it. Approving computes it again and runs nothing if it changed. `matchesApprovedNotice` from `@agent-native/core/server/request-context` lets the running action check the data it is about to use against what its owner approved.
