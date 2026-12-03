---
"@agent-native/core": patch
---

Add `agent-native builder-import`, which ZIPs an app (leaving out `.env` and git-ignored files) and creates a Builder project from it through Builder's project import. It signs in to Builder in the browser, where the person picks the space, and revokes the sign-in when it's done; a Builder personal access token with `--space` still works where no browser can open. It prints the project link; `--as-is` skips the port to the agent-native starter, and `--dry-run` lists what would be sent.
