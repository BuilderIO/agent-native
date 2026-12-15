---
"@agent-native/core": patch
---

Apps built with `AGENT_NATIVE_RELEASE_MIGRATIONS=1` no longer run boot-time schema migrations when served as a long-running Node server (`NITRO_PRESET=node-server`, Docker, Cloud Run). The server verifies that the release step applied every schema migration and framework store, and exits at boot or fails the request instead of creating schema itself.
