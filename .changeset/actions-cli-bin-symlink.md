---
"@agent-native/actions": patch
---

Fix the `agent-native-actions` and `actions` commands doing nothing when run through the `node_modules/.bin` symlink, such as `npx agent-native-actions --list` or an npm script.
