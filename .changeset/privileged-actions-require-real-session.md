---
"@agent-native/core": minor
---

Refuse privileged operations to identities every visitor shares. Writing credentials, provider keys, storage, MCP servers or deployment settings, and sending requests with stored credentials, now needs a signed-in account; the `AUTH_DISABLED` identity (`dev@local.test`) and anonymous public sessions get a 403 everywhere except the developer's own machine over localhost, and never inside a Builder cloud dev container. Actions declare this with the new `privileged` option, which `requiresSignedInBrowser` now implies. Ordinary actions in public no-login apps are unchanged. Owners of public sites set keys and storage through deployment environment variables, or from the dev server on localhost.
