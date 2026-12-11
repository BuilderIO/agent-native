---
"@agent-native/core": patch
---

`spawnTask` now applies the `systemPrompt` and `actions` it is given: the queued sub-agent run uses that prompt and only the named actions, instead of the deployment's default prompt and full sub-agent action set.
