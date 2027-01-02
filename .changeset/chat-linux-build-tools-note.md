---
"@agent-native/core": patch
---

The Chat starter README now tells Linux users to install a C/C++ toolchain and `make` before `pnpm install`, so a missing `node-pty` prebuild no longer ends in a `gyp ERR! not found: make` error.
