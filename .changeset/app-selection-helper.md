---
"@agent-native/core": minor
---

Add `publishAppSelection` and `useAppSelection` to `@agent-native/core/client/host`. They post the app's current selection to the host window as `agentNative.selection` on change, and again when the host dispatches `agentNative.selectionRequest`. Design reports the selected layer or the screens selected in the overview.
