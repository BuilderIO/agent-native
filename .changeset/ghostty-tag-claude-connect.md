---
"@agent-native/mod": patch
---

Ghostty Tag now offers Connect Claude inline when Claude Code is signed out, instead of reporting a generic failure. Pressing it runs Claude Code's own sign-in, verifies it, and resumes your request once with the same question and screen context. Escape cancels the sign-in and nothing resumes.
