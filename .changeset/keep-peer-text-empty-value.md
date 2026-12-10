---
"@agent-native/toolkit": patch
---

`SharedRichEditor` with an empty `value` and a live Y.Doc no longer clears text a peer wrote after the editor mounted when this tab later becomes the lead client or its awareness changes.
