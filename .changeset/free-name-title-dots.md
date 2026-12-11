---
"@agent-native/core": patch
---

`nextFreeName` and `isFreeNameFor` only treat a final `.ext` made of letters and digits as a file extension. A taken title such as "Sales vs. Target" or "Revenue v2.5" now gets "Sales vs. Target-2" and "Revenue v2.5-2" instead of "Sales vs-2. Target" and "Revenue v2-2.5", and a dot in a folder name no longer splits a path.
