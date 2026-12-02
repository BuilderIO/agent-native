---
"@agent-native/core": patch
---

Permission or read-only filesystem errors while writing Code agent run records, transcripts, or the command allowlist now fail with an error that names the affected directory, includes the original error message, points at `AGENT_NATIVE_CODE_AGENTS_HOME`, and keeps the original error as its cause. The CLI reports these errors as `cli.crash` instead of `cli.scaffold.import_error`.
