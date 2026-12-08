---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Add AN Studio support behind the `an-studio` LaunchDarkly flag, off by default. With the flag on, chat and Design's Fusion calls run on one Builder service account (`anStudioBuilderAccount`), and apps get Fusion project, draft-branch, merge, delete and abort helpers. Also adds `registerBeforeAgentTurnGate`, `grantResourceAccess` `actorMinRole`, `creditsBilled` on branch status, pinned-commit `createFusionBranch`, and the toolkit `VARIANTS` export.
