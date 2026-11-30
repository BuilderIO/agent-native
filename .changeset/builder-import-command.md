---
"@agent-native/core": patch
---

Add `agent-native builder-import`, which ZIPs an app (leaving out `.env` and git-ignored files) and creates a Builder project from it through Builder's project import, using a Builder personal access token. It prints the project link; `--as-is` skips the port to the agent-native starter, and `--dry-run` lists what would be sent.
