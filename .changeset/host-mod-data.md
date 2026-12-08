---
"@agent-native/core": minor
---

Add `get-mod-data` and `set-mod-data` actions for host app mods. Store preferences in an `options` collection and record metadata under a collection such as `app.document`, keyed by the record ID. Values default to private user scope within the active workspace. Organization members can read shared values, and organization admins and owners can write them.
