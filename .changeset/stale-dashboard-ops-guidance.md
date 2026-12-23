---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

After an interrupted `update-dashboard` run, the continuation note recommends ID-based `mutate-dashboard` edits for adding panels. Calls interrupted by the run time limit no longer count toward the repeated-failure stop. During internal continuation or recovery, the agent can repeat an interrupted read and holds back an interrupted write until its outcome is confirmed. A fresh user turn can receive guidance about the previous turn without inheriting that runtime hold.

Every `update-dashboard` call using JSON-pointer `ops` now requires `expectedUpdatedAt`, including calls from the app UI, embedded panels, and the CLI. A missing or stale revision leaves the dashboard unchanged. Full-config saves and `panelOrder` keep their existing behavior.

Tool and extension bridge requests cannot claim the signed-in browser's UI authority.
