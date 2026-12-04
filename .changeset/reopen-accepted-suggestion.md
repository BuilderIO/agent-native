---
"@agent-native/core": minor
---

Add a `reopen-resource-suggestion` action, and its `useReopenResourceSuggestion` hook, that undoes accepting a suggestion: it puts back the words the accept replaced, makes the suggestion pending again as its next revision and reopens its comment thread. As after an amendment, a later accept or reject must send that new revision as `observedRevision`. It refuses with 409 `suggestion_stale`, changing nothing, when those words have been edited since. Adapters opt in by returning the undoing operations from the new `reopenOperations`; core then writes them through `coordinateDecision` and `apply` as an accept, with `reopening` set. A retry of the undone accept's own idempotency key now fails with 409 `suggestion_conflict` instead of reporting the suggestion accepted without writing it.
