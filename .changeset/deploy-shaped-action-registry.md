---
"@agent-native/core": patch
---

The generated action registry that dev servers and tests import now serves each action the way a deploy build does: an entry built from its metadata after a JSON round trip, whose module (already imported) is handed back on first use. Code that only works with eager modules now fails in tests instead of only on deployed apps. `preloadedActionModuleSource` returns the module behind an entry for tests that inspect raw definitions, and pending lazy actions are shared across duplicate copies of core.
