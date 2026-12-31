---
"@agent-native/core": minor
"@agent-native/toolkit": minor
---

Credential failures are typed and say what to fix. `CredentialUnavailableError` carries the provider, auth method, OAuth grant type, whose credential it is (`secretScope`), the key name and a reason (missing, expired, revoked, rejected, insufficient-scope, unreadable or policy), and builds a message like "Your HubSpot OAuth connection has expired. Reconnect HubSpot." Actions answer it with a 409 the shared toast shows as written, and the agent's tool result carries its code.

Provider API credential failures throw it in place of plain errors. A saved credential this deployment can't decrypt throws `AppSecretDecryptionError`, now part of the same family, instead of reading as missing or falling through to another scope; `resolveCredentialForScope` ignores its `throwOnUnreadable` option. Private blob storage raises the same error.

Chat shows which credentials a provider request ran with ("Ran with your HubSpot OAuth"), and Settings shows each key's method and whose value is in use, with an Unreadable label for keys that can't be decrypted.
