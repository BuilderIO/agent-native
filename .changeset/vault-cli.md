---
"@agent-native/core": patch
---

Add `agent-native vault` to connect an app to AN Vault: `connect`, run from `apps/<app-id>`, requests the app with a key made on this machine and waits for approval in the browser (approving replaces the key if the workspace already has the app), `--reenroll` gives it a new key, and `status`, `set`, `get`, `list` and `delete` try the connection out with app items.
