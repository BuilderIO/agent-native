---
"@agent-native/core": minor
"@agent-native/toolkit": minor
---

Credential failures are typed and say what to fix. `CredentialUnavailableError` carries the provider, auth method, OAuth grant type, whose credential it is (`secretScope`), the key name and a reason (missing, expired, revoked, rejected, insufficient-scope, unreadable or policy), and builds a message like "Your HubSpot OAuth connection has expired. Reconnect HubSpot." Actions answer it with a 409 the shared toast shows as written, and the agent's tool result carries its code and details. The underlying error stays on `cause` for server logs; the client and agent get only a short provider code such as `slack: invalid_grant` in `details.cause`, and the browser console logs credential failures with the request id.

Provider API credential failures throw it in place of plain errors. A saved credential this deployment can't decrypt throws `AppSecretDecryptionError`, now part of the same family, instead of reading as missing or falling through to another scope. `resolveCredentialForScope` drops its `throwOnUnreadable` option. Private blob storage raises the same error, and staged uploads answer it as `storage_unavailable` with its message. A missing OAuth app names the key only when half of an ID/secret pair is saved. `deleteResolvedCredential` can still remove a row it can't decrypt, and the AgentKit capability catalog leaves out only the provider whose key is unreadable. The errors are exported from `@agent-native/core/secrets/errors`.

Chat shows which credentials a provider request ran with ("Ran with your HubSpot OAuth"), and Settings shows each key's method and whose value is in use, with an Unreadable label for keys that can't be decrypted.
