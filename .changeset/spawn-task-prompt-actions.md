---
"@agent-native/core": patch
---

`spawnTask` now applies the `systemPrompt` and `actions` it is given. A custom `systemPrompt` replaces the sub-agent's default prompt and the task owner's app resources are appended when the run executes. The child's actions are limited to the declared `actions` (narrowed by `allowedActionNames`) and never exceed the parent run's allowlist. The built-in `agent-teams` tool no longer persists the parent's composed prompt with the queued run; the sub-agent runs on the deployment's sub-agent prompt plus the owner's resources.
