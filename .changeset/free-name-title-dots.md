---
"@agent-native/core": patch
---

`nextFreeName` and `isFreeNameFor` only treat a final `.ext` as a file extension when it is made of letters and digits and contains at least one letter (`.png`, `.mp4`). A digits-only suffix such as the `.5` in "Revenue v2.5" is part of the title, as is a dot followed by a space or another character. A taken title such as "Sales vs. Target" or "Revenue v2.5" now gets "Sales vs. Target-2" and "Revenue v2.5-2" instead of "Sales vs-2. Target" and "Revenue v2-2.5", and a dot in a folder name no longer splits a path.
