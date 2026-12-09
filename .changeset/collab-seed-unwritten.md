---
"@agent-native/core": minor
---

`createCollabPlugin` takes `seedUnwritten`, which builds the first state of a document nothing has written yet when an editor reads it, so the editor opens on that state instead of building a seed and sending it back before it can type. Viewers' reads and clients that bring a saved copy of the document never call it. `seedXmlFragmentIfEmpty` takes `onlyIfUnwritten`, which also refuses a document holding any write, even one cleared since or one still waiting on an earlier write. An editor whose early state read fails or can't be read reads again instead of opening read-only.
