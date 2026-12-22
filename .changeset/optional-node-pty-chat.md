---
"@agent-native/core": patch
---

Generated chat apps now list `node-pty` as an optional dependency, so `pnpm install` continues on Linux machines without `make` while terminal support is kept when the native module compiles.
