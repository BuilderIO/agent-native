---
"@agent-native/core": patch
---

Fix collab editors on heavily edited documents silently missing changes after falling behind. When a document's state vector is too long to send in a URL, catching up now asks for the whole state, as opening a document already does.
