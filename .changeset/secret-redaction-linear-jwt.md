---
"@agent-native/core": patch
---

Replace the backtracking JWT regex in `redactSecretsInText` with a linear scanner so repeated `eyJ-` inputs stay O(n).
