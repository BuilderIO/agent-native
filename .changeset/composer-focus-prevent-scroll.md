---
"@agent-native/toolkit": patch
---

`TiptapComposerHandle.focus`, `setText`, and `setSelection` accept `{ preventScroll: true }`, so a host can focus a composer that is still moving into place without scrolling the page to wherever it happens to be. A composer that clears itself after a send keeps focus without scrolling its container.
