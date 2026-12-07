---
"@agent-native/core": patch
---

`readBuilderBranchFiles` accepts `appPath: "."` to read a repo-root app, with higher size limits, and reports symlinks and oversized files in a `skipped` list instead of failing. The `apps/<id>` behavior is unchanged.
