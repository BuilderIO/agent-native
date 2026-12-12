---
"@agent-native/core": patch
---

`deleteWorkspaceConnection` takes `exclusiveToApp`, deleting only while that app is the connection's sole allowed app with no other app's grant, and `deleteAppSecretIfVersion` is now exported from `@agent-native/core/secrets`.
