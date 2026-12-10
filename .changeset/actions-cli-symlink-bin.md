---
"@agent-native/actions": patch
---

Fix the `actions` CLI exiting silently when launched through a package-manager bin symlink such as `pnpm exec actions`.
