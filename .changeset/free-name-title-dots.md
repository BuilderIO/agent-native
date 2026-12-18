---
"@agent-native/core": patch
---

`nextFreeName` and `isFreeNameFor` now accept `{ kind: "title" }` to number the full title, as in `Revenue v2.5-2` or `Example.com-2`. Default filename numbering stays the same, including `archive-2.001` for `archive.001`.
