---
"@agent-native/core": patch
---

Writing a Code agent run record into a store directory the process cannot write to (permission denied, or a read-only filesystem) now fails with an error that names the runs directory, includes the original error message, points at `AGENT_NATIVE_CODE_AGENTS_HOME`, and keeps the original error as its cause. The CLI reports it as a crash instead of a scaffolder import failure.
