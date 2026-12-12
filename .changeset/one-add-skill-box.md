---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Settings → Skills has one Add skill box. It takes a GitHub link to a repo, folder or `SKILL.md` (read through the person's GitHub connection, or GitHub's public download), a ZIP, a Claude `.skill` file, a ChatGPT skill download, a folder, a `SKILL.md`, pasted text, or a description for the agent to write from. It previews each skill with its files and any lines worth a second look, then adds the picked skills for you, or for the whole organization when an admin chooses "Add for everyone". Each skill keeps every text file it came with. The box is served by a new `POST /_agent-native/resources/skills-import` route, and `useSkillImport()` calls it from the client.
