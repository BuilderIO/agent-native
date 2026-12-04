---
"@agent-native/core": patch
---

In a source checkout, the `agent-native` CLI now runs its built output after any successful build. Before, a build that had nothing to recompile, such as one after restoring a build cache onto a fresh checkout, left the built files older than the source, so every command took the slower on-the-fly TypeScript path until a source file changed.
