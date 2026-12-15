---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Removing a skill in Settings → Skills now removes every file in its folder, not only its `SKILL.md`, and adding it again keeps its name instead of getting `-2`. Where the host moves removed skills to Trash, the whole folder moves and restores together. `useDeleteResource({ skillFolder: true })` and `DELETE /_agent-native/resources/:id?skillFolder=true` ask for this; a delete without them still deletes one file.
