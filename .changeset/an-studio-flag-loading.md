---
"@agent-native/core": patch
---

Add `useLaunchDarklyFlagStatus`, which reports whether a LaunchDarkly flag is still loading or failed to load, so callers can hold off on flag-dependent actions instead of reading a default `false`.
