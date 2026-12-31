---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

A saved credential this deployment can't decrypt now fails with a 409 that names it, instead of reading as missing or falling through to another scope's value. The shared toast shows the message, Settings marks the key Unreadable, and the agent's tool result carries `app_secret_unreadable`. Private blob storage raises the same error. `resolveCredentialForScope` always throws on an unreadable row, so its `throwOnUnreadable` option is ignored.
