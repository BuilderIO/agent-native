---
"@agent-native/otel": patch
"@agent-native/dispatch": patch
"@agent-native/skills": patch
---

The package test script now scopes Vitest to `src` with `--dir`, so passing test files runs only those files.
