---
"@agent-native/toolkit": patch
---

A registry block no longer selects itself and focuses the editor when someone presses inside a panel, dialog or menu it opened, so those layers stay open. `SheetContent` takes a `container`, like `DialogContent`, so a sheet can open inside another layer.
