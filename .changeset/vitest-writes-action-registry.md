---
"@agent-native/core": patch
---

App tests can import the generated action registry: the shared Vitest config now writes `.generated/actions-registry.ts` for apps with an `actions/` folder before tests run, as dev, build and `agent-native typecheck` already do.
