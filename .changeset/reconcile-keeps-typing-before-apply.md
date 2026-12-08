---
"@agent-native/toolkit": patch
---

`useCollabReconcile` recognises a value the editor already shows even when the editor's text differs from it only in ways applying it wouldn't change, such as the empty paragraph kept at the end. It used to schedule an apply of that value for the next tick, and anything typed in between was replaced by it. Now, when the text doesn't match, the hook parses the value and asks the surgical apply whether it would change the doc; if not, it records the value as applied and schedules nothing. It skips that parse while someone is typing.
