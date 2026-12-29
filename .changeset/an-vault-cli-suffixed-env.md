---
"@agent-native/core": patch
---

`agent-native vault connect` writes the app's AN Vault credential under the names its runtime reads, suffixed with the app's id (`AGENT_NATIVE_VAULT_APP_KEY__DISPATCH`). Connections written under the unsuffixed names still work and move to the suffixed names on the CLI's next write.
