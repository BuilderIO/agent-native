---
"@agent-native/core": patch
---

Add `agent-native an-vault` to connect an app to AN Vault: `connect` requests a deployment with a key made on this machine and waits for approval in the browser, `--reenroll` gives it a new key, and `status`, `set`, `get`, `list` and `delete` try the connection out with app items.
