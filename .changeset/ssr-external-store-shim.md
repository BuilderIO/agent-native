---
"@agent-native/core": patch
---

Resolve `use-sync-external-store` to the ESM shim during server rendering too, so Base UI stores no longer load a second React copy and crash production SSR.
