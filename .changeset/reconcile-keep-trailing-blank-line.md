---
"@agent-native/toolkit": patch
---

Add a `keepTrailingBlankLine` option to `useCollabReconcile` and `applyDocSurgically`. Set it false when the editor shows a draft built from the incoming value, so another writer's text in the page's empty last line replaces that line instead of landing above it.
