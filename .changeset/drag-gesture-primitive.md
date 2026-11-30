---
"@agent-native/core": patch
---

Add `createDragGesture` / `useDragGesture` to `@agent-native/core/client/drag-gesture` and `@agent-native/core/client/use-drag-gesture`: a zero-render, rAF-coalesced finger-tracking drag primitive for mobile WebViews with axis locking, iOS edge-back guarding, velocity flick commit, rubber banding, once-per-crossing threshold callbacks, and ghost-click suppression.
