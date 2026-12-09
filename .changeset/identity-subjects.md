---
"@agent-native/core": patch
---

Key user-scoped secrets by a random per-user `subject_id` instead of the user's email, so a new account that later holds an old address starts with no secrets. A user's existing email-keyed secrets move onto their subject the first time they save a secret; email changes move the subject, and leaving the whole workspace deletes it with the user's secrets.
