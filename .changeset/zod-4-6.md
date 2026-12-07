---
"@agent-native/core": patch
"@agent-native/creative-context": patch
"@agent-native/pinpoint": patch
"@agent-native/scheduling": patch
---

Requires zod ^4.6.7, which builds schemas about 2.5x faster at server startup. Provider tool schemas still send tuples open (zod 4.6 closes them with `items: false` and `maxItems`), and action input errors still name the field that failed inside a union, which zod 4.6 otherwise reports as "Invalid input". `flattenUnionIssues` is exported from `@agent-native/core/action` for apps that report zod issues themselves.
