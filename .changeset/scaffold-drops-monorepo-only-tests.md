---
"@agent-native/core": patch
---

Scaffolded apps and workspaces no longer include template tests that import sibling templates or monorepo packages, so `pnpm typecheck` passes in a fresh Dispatch workspace.
